// Exercise the built app locally with throwaway keys and no external services.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'

const requireFromRoot = createRequire(import.meta.url)
const { launchBrowser, newCardPage } = requireFromRoot('../.test-build/lib/scraper-policy.js')
const browser = await launchBrowser()
try {
  const page = await newCardPage(browser, 'tcgplayer')
  await page.setContent('<h1>Sample card</h1>')
  assert.equal(await page.textContent('h1'), 'Sample card')
  await assert.rejects(page.goto('https://example.invalid/'), /ERR_BLOCKED_BY_CLIENT/)
} finally {
  await browser.close()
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
  console.log('Built app access and Chromium checks passed')
} finally {
  server.kill()
}
