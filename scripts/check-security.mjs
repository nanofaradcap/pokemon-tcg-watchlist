// Exercise the built app locally with throwaway keys and no external services.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'

const requireFromRoot = createRequire(import.meta.url)
const policy = requireFromRoot('../.test-build/lib/scraper-policy.js')
const { launchBrowser, newCardPage } = policy
const browser = await launchBrowser()
try {
  const page = await newCardPage(browser, 'tcgplayer')
  await page.setContent('<h1>Sample card</h1>')
  assert.equal(await page.textContent('h1'), 'Sample card')
  await assert.rejects(page.goto('https://example.invalid/'), /ERR_BLOCKED_BY_CLIENT/)
} finally {
  await browser.close()
}

// Use the production extractors with local HTML in place of vendor requests.
policy.newCardPage = async (browser, source) => {
  const page = await newCardPage(browser, source)
  const html = source === 'tcgplayer'
    ? '<h1>Sample Card</h1><p>Market Price $12.50</p>'
    : '<h1 id="product_name">Sample Card #1</h1><div id="price_data"><div id="used_price"><span class="price">$7.75</span></div></div>'
  page.goto = async () => page.setContent(html)
  return page
}
try {
  const { scrapeTcgplayer } = requireFromRoot('../.test-build/lib/tcgplayer-scraping.js')
  const { scrapePriceCharting } = requireFromRoot('../.test-build/lib/pricecharting-scraping.js')
  const tcg = await scrapeTcgplayer('https://www.tcgplayer.com/product/123/sample', '123')
  assert.equal(tcg.marketPrice, 12.5)
  const pc = await scrapePriceCharting('https://www.pricecharting.com/game/pokemon/sample')
  assert.equal(pc.ungradedPrice, 7.75)
  console.log('Card extraction fixtures passed')
} finally {
  policy.newCardPage = newCardPage
}

const editor = randomBytes(32).toString('hex')
const admin = randomBytes(32).toString('hex')
const origin = 'http://127.0.0.1:3217'
const server = spawn(process.execPath, [requireFromRoot.resolve('next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', '3217'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    WATCHLIST_EDITOR_KEY: editor, WATCHLIST_ADMIN_KEY: admin,
    DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/watchlist_test',
    REDIS_URL: '', GITHUB_TOKEN: '',
  },
})

try {
  const endpoint = origin + '/api/editor'
  for (let i = 0; i < 50; i++) {
    assert.equal(server.exitCode, null)
    if (await fetch(endpoint).then(r => r.ok).catch(() => false)) break
    await sleep(200)
  }
  const headers = { 'Content-Type': 'application/json', 'x-watchlist-request': '1', origin }
  const login = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(editor) })
  assert.equal(login.status, 200)
  const cookie = login.headers.get('set-cookie')
  assert.match(cookie, /^__Host-watchlist-editor=/)
  assert.match(cookie, /; HttpOnly/i)
  assert.match(cookie, /; Secure/i)
  assert.match(cookie, /; SameSite=strict/i)
  const session = { ...headers, cookie: cookie.split(';')[0] }
  const status = await fetch(endpoint, { headers: session })
  assert.deepEqual(await status.json(), { editing: true })

  // Empty input stops at validation and never starts a scrape or database write.
  const add = h => fetch(origin + '/api/cards', { method: 'POST', headers: h, body: '{}' })
  assert.equal((await add(headers)).status, 401)
  assert.equal((await add(session)).status, 400)
  assert.equal((await add({ ...session, origin: 'https://other.invalid' })).status, 401)
  for (const route of ['export', 'test-redis', 'refresh-daily-minimal']) {
    assert.equal((await fetch(origin + '/api/' + route, { headers: session })).status, 401)
  }
  assert.equal((await fetch(origin + '/api/trigger-github-action')).status, 405)
  assert.equal((await fetch(endpoint, { method: 'DELETE', headers: session })).status, 200)
  // Exercise the controls and the cookie in a real browser. Only the public
  // card listing is mocked, so no database or vendor access is needed.
  const ui = await launchBrowser()
  try {
    const page = await ui.newPage()
    page.setDefaultTimeout(10000)
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname === '/api/cards') return route.fulfill({ json: [] })
      return route.continue()
    })
    await page.goto(origin + '/work')
    const button = name => page.getByRole('button', { name, exact: true })
    await button('Edit watchlist').click()
    await page.getByLabel('Editor key').fill(editor)
    await button('Unlock').click()
    await button('Add Card').waitFor()
    await page.reload()
    await button('Lock editing').click()
    await button('Edit watchlist').waitFor()
    assert.equal((await page.context().cookies()).some(c => c.name === '__Host-watchlist-editor'), false)
  } finally {
    await ui.close()
  }
  console.log('Built app access and Chromium checks passed')
} finally {
  server.kill()
}
