import { beforeEach, describe, it, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { checkApiSecret, checkCardWrite, editorSessionResponse, hasEditorSession, isEditorRequest } from '../api-auth'

const admin = 'a'.repeat(40)
const editor = 'e'.repeat(40)
const origin = 'https://watchlist.test'
const browser = { 'x-watchlist-request': '1', 'sec-fetch-site': 'same-origin', origin }

function request(headers: Record<string, string> = {}, query = '') {
  return new NextRequest(origin + '/api/cards' + query, { method: 'POST', headers })
}

function login() {
  const response = editorSessionResponse(editor)
  assert.equal(response.status, 200)
  const cookie = response.cookies.getAll()[0]
  assert.equal(cookie.httpOnly, true)
  assert.equal(cookie.sameSite, 'strict')
  assert.ok(!cookie.value.includes(editor))
  return cookie.name + '=' + cookie.value
}

// Each test file runs in its own Node test process.
beforeEach(() => {
  process.env.WATCHLIST_ADMIN_KEY = admin
  process.env.WATCHLIST_EDITOR_KEY = editor
  delete process.env.API_SECRET
})
afterEach(() => { mock.restoreAll() })

describe('watchlist access', () => {
  it('rejects legacy keys, missing configuration, weak keys and shared credentials', () => {
    process.env.API_SECRET = admin
    assert.equal(checkApiSecret(request({ 'x-api-secret': admin }))?.status, 401)
    delete process.env.WATCHLIST_ADMIN_KEY
    delete process.env.WATCHLIST_EDITOR_KEY
    assert.equal(checkCardWrite(request())?.status, 401)
    assert.equal(editorSessionResponse(editor).status, 503)
    process.env.WATCHLIST_EDITOR_KEY = 'short'
    assert.equal(editorSessionResponse('short').status, 503)
    process.env.WATCHLIST_EDITOR_KEY = editor
    process.env.WATCHLIST_ADMIN_KEY = editor
    assert.equal(editorSessionResponse(editor).status, 503)
    assert.equal(checkApiSecret(request({ 'x-api-secret': editor }))?.status, 401)
  })

  it('accepts only the admin header for privileged operations', () => {
    assert.equal(checkApiSecret(request({}, '?secret=' + admin))?.status, 401)
    assert.equal(checkApiSecret(request({ 'x-api-secret': editor }))?.status, 401)
    assert.equal(checkApiSecret(request({ 'x-api-secret': admin })), null)
    assert.equal(checkCardWrite(request({ 'x-api-secret': admin })), null)
    assert.equal(editorSessionResponse(admin).status, 401)
    assert.equal(editorSessionResponse(null).cookies.getAll()[0].maxAge, 0)
  })

  it('limits an editor cookie to deliberate same-origin card edits', () => {
    const cookie = login()
    const valid = request({ ...browser, cookie })
    assert.equal(checkCardWrite(valid), null)
    assert.equal(checkApiSecret(valid)?.status, 401)
    assert.equal(checkCardWrite(request({ cookie }))?.status, 401)
    assert.equal(checkCardWrite(request({ ...browser, cookie, origin: 'https://other.test' }))?.status, 401)
    assert.equal(isEditorRequest(request({ ...browser, 'sec-fetch-site': 'same-site' })), false)
  })

  it('compares the original host and port when Next normalizes loopback URLs', () => {
    const headers = { ...browser, host: '127.0.0.1:3217', origin: 'https://127.0.0.1:3217' }
    const url = 'https://localhost:3217/api/editor'
    assert.equal(isEditorRequest(new NextRequest(url, { headers })), true)
    assert.equal(isEditorRequest(new NextRequest(url, { headers: { ...headers, origin: 'https://127.0.0.1:3218' } })), false)
  })

  it('rejects changed, expired and rotated sessions', () => {
    const now = Date.now()
    mock.method(Date, 'now', () => now)
    const cookie = login()
    assert.equal(hasEditorSession(request({ cookie: cookie + 'a' })), false)
    process.env.WATCHLIST_EDITOR_KEY = 'b'.repeat(40)
    assert.equal(hasEditorSession(request({ cookie })), false)
    process.env.WATCHLIST_EDITOR_KEY = editor
    mock.method(Date, 'now', () => now + 8 * 60 * 60 * 1000)
    assert.equal(hasEditorSession(request({ cookie })), false)
  })
})
