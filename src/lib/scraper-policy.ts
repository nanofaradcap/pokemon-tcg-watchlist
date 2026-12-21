import { chromium, type Browser, type LaunchOptions } from 'playwright-core'
import { parseCardUrl, type CardSourceType } from './card-url'
import { isCardImageUrl } from './card-images'

// Chromium does not need application credentials, database URLs or CI tokens.
export function browserEnvironment() {
  const env: Record<string, string> = {}
  for (const name of ['PATH', 'HOME', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'TZ', 'LD_LIBRARY_PATH',
    'FONTCONFIG_PATH', 'FONTCONFIG_FILE', 'XDG_RUNTIME_DIR', 'XDG_CACHE_HOME', 'SystemRoot']) {
    const value = process.env[name]
    if (value) env[name] = value
  }
  return env
}

export function allowBrowserRequest(raw: string, source: CardSourceType, document: boolean) {
  try {
    // Apply the same validation to every navigation, including redirected requests.
    if (document) return parseCardUrl(raw).sourceType === source
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
    const domain = source === 'tcgplayer' ? 'tcgplayer.com' : 'pricecharting.com'
    return url.hostname === domain || url.hostname.endsWith('.' + domain)
      || (source === 'pricecharting' && isCardImageUrl(raw))
  } catch {
    return false
  }
}

export async function launchBrowser() {
  const options: LaunchOptions = { headless: true, chromiumSandbox: true }
  if (process.env.VERCEL || process.env.GITHUB_ACTIONS === 'true') {
    // Use the lockfile-verified binary on isolated Linux workers. No remote
    // executable archives are downloaded or extracted from arbitrary URLs.
    const bundled = (await import('@sparticuz/chromium')).default
    options.executablePath = await bundled.executablePath()
    options.args = bundled.args.filter(arg =>
      arg !== '--disable-web-security' && arg !== '--allow-running-insecure-content')
    options.chromiumSandbox = false
  }
  return chromium.launch({ ...options, env: browserEnvironment() })
}

export async function newCardPage(browser: Browser, source: CardSourceType) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    serviceWorkers: 'block',
    acceptDownloads: false,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  })

  // Intercept at the Chromium layer so redirects are checked before each hop.
  const cdp = await page.context().newCDPSession(page)
  cdp.on('Fetch.requestPaused', ({ requestId, request, resourceType }) => {
    const allowed = allowBrowserRequest(request.url, source, resourceType === 'Document')
    const decision = allowed
      ? cdp.send('Fetch.continueRequest', { requestId })
      : cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
    // A navigation can be cancelled while the decision is in flight.
    void decision.catch(() => {})
  })
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  await page.context().routeWebSocket('**/*', socket => socket.close())
  return page
}
