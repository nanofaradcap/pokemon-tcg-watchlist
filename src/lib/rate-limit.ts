import { isIP } from 'node:net'
import { withRedis } from './redis'

export function requestAddress(req: Request): string {
  // Vercel sets this header at the edge. Elsewhere, don't accept arbitrary
  // client-supplied forwarding chains as trusted per-client identifiers.
  const ip = process.env.VERCEL ? req.headers.get('x-vercel-forwarded-for')?.trim() : undefined
  return ip && isIP(ip) ? ip : 'shared'
}

let localWindow = 0
const counters = new Map<string, number>()

function checkLocalLimit(key: string, window: number, limit: number): boolean {
  if (window !== localWindow) {
    counters.clear()
    localWindow = window
  }
  if (!counters.has(key) && counters.size >= 4096) return false
  const count = (counters.get(key) ?? 0) + 1
  counters.set(key, count)
  return count <= limit
}

export async function checkRateLimit(scope: string, ip: string, limit: number): Promise<boolean> {
  const windowSecs = 60
  const window = Math.floor(Date.now() / (windowSecs * 1000))
  const key = `ratelimit:${scope}:${ip}:${window}`
  const allowed = await withRedis(async (client) => {
    const results = await client.multi().incr(key).expire(key, windowSecs).exec()
    return Number(results[0]) <= limit
  }, null)
  return allowed ?? checkLocalLimit(key, window, limit)
}
