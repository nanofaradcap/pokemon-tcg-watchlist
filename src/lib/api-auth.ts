import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'

const production = process.env.NODE_ENV === 'production'
const cookieName = production ? '__Host-watchlist-editor' : 'watchlist-editor'
const sessionSeconds = 8 * 60 * 60

// Use new server-only names so old client bundles cannot authorize requests.
function credential(role: 'admin' | 'editor') {
  const admin = process.env.WATCHLIST_ADMIN_KEY
  const editor = process.env.WATCHLIST_EDITOR_KEY
  const key = role === 'admin' ? admin : editor
  if (!key || key.length < 32 || key.length > 256 || key.trim() !== key || key === process.env.API_SECRET || admin === editor) {
    return undefined
  }
  return key
}

function matches(value: string | null, expected: string): boolean {
  if (!value) return false
  const a = Buffer.from(value)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

// Administrative routes never accept cookies or query credentials.
export function checkApiSecret(req: NextRequest): NextResponse | null {
  const key = credential('admin')
  return key && matches(req.headers.get('x-api-secret'), key) ? null : unauthorized()
}

// The custom header requires a preflight for cross-origin requests. Do not
// enable credentialed CORS on these routes.
export function isEditorRequest(req: NextRequest): boolean {
  const site = req.headers.get('sec-fetch-site')
  const origin = req.headers.get('origin')
  // NextURL can normalize a loopback address to "localhost". Use the exact
  // authority the browser addressed, including the port.
  const host = req.headers.get('host') ?? req.nextUrl.host
  const protocol = process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview'
    ? 'https:' : req.nextUrl.protocol
  return req.headers.get('x-watchlist-request') === '1'
    && (!site || site === 'same-origin')
    && (!origin || origin === protocol + '//' + host)
}

function signature(key: string, payload: string) {
  return createHmac('sha256', key).update('watchlist-editor:' + payload).digest('base64url')
}

export function hasEditorSession(req: NextRequest): boolean {
  const key = credential('editor')
  const cookie = req.cookies.get(cookieName)?.value
  if (!key || !cookie) return false
  const parts = cookie.split('.')
  if (parts.length !== 3) return false
  const [expires, nonce, mac] = parts
  return Number(expires) > Date.now() && matches(mac, signature(key, expires + '.' + nonce))
}

export function checkCardWrite(req: NextRequest): NextResponse | null {
  if (isEditorRequest(req) && hasEditorSession(req)) return null
  return checkApiSecret(req)
}

export function editorSessionResponse(password: string | null) {
  const key = credential('editor')
  const login = password !== null
  let token = ''
  if (login) {
    if (!key) return NextResponse.json({ error: 'Editing is disabled' }, { status: 503 })
    if (!matches(password, key)) return unauthorized()
    const expires = Date.now() + sessionSeconds * 1000
    const payload = expires + '.' + randomBytes(16).toString('base64url')
    token = payload + '.' + signature(key, payload)
  }

  const response = NextResponse.json({ editing: login }, { headers: { 'Cache-Control': 'no-store' } })
  response.cookies.set(cookieName, token, {
    path: '/', httpOnly: true, secure: production, sameSite: 'strict',
    maxAge: login ? sessionSeconds : 0,
  })
  return response
}
