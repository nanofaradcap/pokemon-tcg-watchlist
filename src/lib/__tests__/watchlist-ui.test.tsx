import { after, afterEach, before, beforeEach, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { act } from 'react'
import type { Root } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import { profileKeys } from '../profile-storage'

// Initialize DOM-dependent modules after installing the browser environment.
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://watchlist.test' })
let reactDom: typeof import('react-dom/client')
let query: typeof import('@tanstack/react-query')
let WatchlistWrapper: typeof import('../../components/watchlist-wrapper').WatchlistWrapper
let root: Root
let client: import('@tanstack/react-query').QueryClient
let container: HTMLDivElement
const card = { id: '1', name: 'Pikachu', url: 'https://www.tcgplayer.com/product/123', marketPrice: 5 }
const other = { ...card, id: '2', name: 'Lugia', marketPrice: 8 }
const button = (label: string) => {
  const target = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.startsWith(label))
  assert.ok(target, `Missing button: ${label}`)
  return target
}

before(async () => {
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
  reactDom = await import('react-dom/client')
  query = await import('@tanstack/react-query')
  WatchlistWrapper = (await import('../../components/watchlist-wrapper')).WatchlistWrapper
})
after(() => dom.window.close())
beforeEach(() => {
  window.localStorage.clear()
  for (const key of Object.values(profileKeys)) document.cookie = key + '=; Max-Age=0; path=/'
  container = document.createElement('div')
  document.body.appendChild(container)
  client = new query.QueryClient({ defaultOptions: {
    queries: { retry: false, staleTime: 30000, gcTime: Infinity },
    mutations: { gcTime: Infinity },
  } })
  mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected request') })
})
afterEach(async () => {
  await act(async () => root.unmount())
  client.clear()
  container.remove()
  mock.restoreAll()
})

function view(scope: 'home' | 'work' = 'home') {
  return (
    <query.QueryClientProvider client={client}>
      <WatchlistWrapper scope={scope} initialProfile={scope === 'home' ? 'Chen' : undefined} />
    </query.QueryClientProvider>
  )
}

async function mount(scope: 'home' | 'work' = 'home') {
  root = reactDom.createRoot(container)
  await act(async () => root.render(view(scope)))
}

async function fill(type: 'url' | 'search', text: string) {
  const input = container.querySelector(`input[type="${type}"]`)
  assert.ok(input)
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(input, text)
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}

it('hydrates the server list before switching to the saved profile without a render mismatch', async () => {
  const { renderToString } = await import('react-dom/server')
  client.setQueryData(['cards', 'Chen'], [{ ...card, lastCheckedAt: '2026-11-11T01:00:00Z' }])
  client.setQueryData(['cards', 'Pho'], [other])
  window.localStorage.setItem(profileKeys.home, 'Pho')
  container.innerHTML = renderToString(view())
  assert.match(container.textContent ?? '', /Pikachu/)
  const errors: unknown[] = []
  await act(async () => {
    root = reactDom.hydrateRoot(container, view(), { onRecoverableError: error => errors.push(error) })
  })
  assert.deepEqual(errors, [])
  assert.equal(button('Pho').getAttribute('aria-pressed'), 'true')
  assert.match(container.textContent ?? '', /Lugia/)
  assert.doesNotMatch(container.textContent ?? '', /Pikachu/)
})

it('keeps home and work independent and reuses fresh lists without refetches', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => Response.json([]))
  window.localStorage.setItem(profileKeys.home, 'Ying')
  window.localStorage.setItem(profileKeys.work, 'Rachel')
  client.setQueryData(['cards', 'Rachel'], [card])
  client.setQueryData(['cards', 'Connor'], [other])
  await mount('work')
  assert.equal(button('Rachel').getAttribute('aria-pressed'), 'true')
  await act(async () => button('Connor').click())
  assert.match(container.textContent ?? '', /Lugia/)
  assert.equal(window.localStorage.getItem(profileKeys.home), 'Ying')
  assert.equal(window.localStorage.getItem(profileKeys.work), 'Connor')
  assert.equal(fetch.mock.callCount(), 0)
})

it('keeps fallback images mounted across form edits, price sorting and filtering', async () => {
  client.setQueryData(['cards', 'Chen'], [card, other])
  await mount()
  const img = container.querySelector('img[alt="Pikachu"]')
  assert.ok(img)
  await act(async () => { img.dispatchEvent(new dom.window.Event('error')) })
  const fallback = img.getAttribute('src')
  assert.match(fallback ?? '', /product-images/)
  await fill('url', 'https://example.com')
  await act(async () => button('Add Card').click())
  assert.match(container.querySelector('[role=alert]')?.textContent ?? '', /HTTPS link/)
  await act(async () => button('Price').click())
  assert.equal(container.querySelector('img'), img)
  await fill('search', 'pika')
  assert.equal(container.querySelectorAll('img').length, 1)
  assert.equal(container.querySelector('img'), img)
  assert.equal(img.getAttribute('src'), fallback)
})

it('invalidates only the original list when a pending add finishes after a profile switch', async () => {
  let resolve!: (response: Response) => void
  const fetch = mock.method(globalThis, 'fetch', () => new Promise<Response>((done) => { resolve = done }))
  client.setQueryData(['cards', 'Chen'], [])
  client.setQueryData(['cards', 'Ying'], [other])
  await mount()
  await fill('url', card.url)
  await act(async () => button('Add Card').click())
  assert.equal(fetch.mock.callCount(), 1)
  const request = fetch.mock.calls[0].arguments[1] as RequestInit
  assert.equal(request.method, 'POST')
  assert.deepEqual(JSON.parse(String(request.body)), { url: card.url, profile: 'Chen' })
  await act(async () => button('Ying').click())
  await act(async () => resolve(Response.json(card)))
  assert.equal(client.getQueryState(['cards', 'Chen'])?.isInvalidated, true)
  assert.equal(client.getQueryState(['cards', 'Ying'])?.isInvalidated, false)
  assert.match(container.textContent ?? '', /Lugia/)
  assert.equal(fetch.mock.callCount(), 1)
})

it('shows unsynced for missing quotes even after a recent source check', async () => {
  client.setQueryData(['cards', 'Chen'], [
    { ...card, marketPrice: undefined, lastCheckedAt: new Date(), priceUpdatedAt: null },
    { ...other, lastCheckedAt: new Date(), priceUpdatedAt: new Date(Date.now() - 7200000).toISOString() },
  ])
  await mount()
  assert.match(container.textContent ?? '', /not yet synced/)
  assert.match(container.textContent ?? '', /2h ago/)
  assert.doesNotMatch(container.textContent ?? '', /just now/)
})
