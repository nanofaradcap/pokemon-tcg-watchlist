import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { checkApiSecret } from '@/lib/api-auth'
import { withRedis } from '@/lib/redis'

export async function GET(req: NextRequest) {
  const authError = checkApiSecret(req)
  if (authError) return authError

  const ok = await withRedis(async (client) => {
    const key = 'test:connection:' + randomUUID()
    await client.setEx(key, 60, 'ok')
    const value = await client.get(key)
    await client.del(key)
    return value === 'ok'
  }, false)

  return NextResponse.json({ status: ok ? 'success' : 'error' }, {
    status: ok ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
