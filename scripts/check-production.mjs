import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'

const production = 'https://cards.chencat.com'
const candidate = process.argv.includes('--candidate')
const origin = candidate ? 'http://127.0.0.1:3030' : production
const health = await fetch(production + '/api/health')
assert.equal(health.status, 200)
const info = await health.json()
assert.equal(info.status, 'healthy')
assert.equal(info.database, 'connected')
console.log('Database healthy at', info.timestamp)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ timezoneId: 'America/Los_Angeles' })
  const failures = []
  let reads = 0
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() !== 'GET' && request.method() !== 'HEAD') {
      if (url.pathname.startsWith('/api/')) failures.push('Unexpected write')
      return route.abort()
    }
    if (url.origin === origin && url.pathname === '/api/cards') {
      reads++
      if (candidate) {
        const profile = url.searchParams.get('profile')
        assert.ok(['Chen', 'Tiff'].includes(profile))
        const data = await fetch(production + '/api/cards?profile=' + profile)
        assert.equal(data.status, 200)
        return route.fulfill({ status: 200, contentType: 'application/json', body: await data.text() })
      }
    }
    return route.continue()
  })
  page.on('pageerror', error => failures.push(error.name + ' ' + error.message.slice(0, 80)))
  page.on('console', msg => {
    if (msg.type() === 'error' && /React error|hydrat/i.test(msg.text())) failures.push('React rendering error')
  })
  const home = await page.goto(origin, { waitUntil: 'domcontentloaded' })
  assert.equal(home.status(), 200)
  const first = await home.text()
  if (candidate) await page.getByRole('searchbox').waitFor({ timeout: 20000 })
  const hasSearch = candidate ? await page.getByRole('searchbox').isVisible() : first.includes('Search by name, set, or number')
  console.log('New search present:', hasSearch, 'on', origin)
  const prices = page.locator('a').filter({ hasText: /^\$[\d.]+$/ })
  const cards = page.getByText('TCG Price', { exact: true })
  await expect(cards).toHaveCount(12, { timeout: 15000 })
  await expect(prices).toHaveCount(15)
  const snapshot = await prices.allTextContents()
  const expected = ["$96.99","$75.00","$38.00","$31.95","$97.99","$99.98","$48.12","$59.98","$6.00","$8.49","$12.98","$12.73","$50.00","$97.00","$109.23"]
  console.log('Home: 12 cards, 15 linked prices. Values match baseline:', snapshot.join('|') === expected.join('|'))
  assert.equal(snapshot.join('|') === expected.join('|'), true)
  const search = page.getByRole('searchbox')
  if (hasSearch) {
    const initialReads = reads
    await search.fill('Charizard')
    await expect(cards).toHaveCount(4)
    await search.fill('no such card 0')
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(cards).toHaveCount(12)
    await page.getByRole('button', { name: 'Price', exact: true }).click()
    await expect(prices.first()).toHaveText('$6.00')
    await page.getByRole('button', { name: /Price ascending/ }).click()
    await expect(prices.first()).toHaveText('$97.00')
    assert.equal(reads, initialReads)
    await page.getByLabel('Card URL').fill('https://example.com')
    await page.getByRole('button', { name: 'Add Card' }).click()
    await expect(page.getByText(/Use an HTTPS link/)).toBeVisible()
    console.log('Search, clear, both price directions, and invalid URL handling passed without an API call')
    await page.getByRole('button', { name: 'Tiff', exact: true }).click()
    await expect(cards).toHaveCount(43, { timeout: 20000 })
    await page.getByRole('button', { name: 'Chen', exact: true }).click()
    await expect(cards).toHaveCount(12)
    await page.setViewportSize({ width: 390, height: 844 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    console.log('Profile switching and phone width passed')
  }
  const work = await page.goto(origin + '/work', { waitUntil: 'domcontentloaded' })
  assert.equal(work.status(), 200)
  await expect(cards).toHaveCount(43, { timeout: 15000 })
  await expect(prices).toHaveCount(47)
  console.log('Work: 43 cards, 47 linked prices')
  console.log('Rendering or unexpected write errors:', failures.length)
  assert.equal(hasSearch, true, 'Production has not received the new release')
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
