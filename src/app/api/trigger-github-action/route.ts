import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkApiSecret } from '@/lib/api-auth'
import { checkRateLimit } from '@/lib/rate-limit'

const integer = (min: number, max: number) =>
  z.union([z.number(), z.string().regex(/^\d+$/)]).transform(value => Number(value)).pipe(z.number().int().min(min).max(max))

const dispatch = z.strictObject({
  batch_size: integer(1, 50).default(10),
  delay_minutes: integer(1, 60).default(2),
  dry_run: z.union([z.boolean(), z.enum(['true', 'false'])]).default(false),
  max_cards: z.union([z.literal(''), integer(1, 10000)]).default(''),
})

export async function POST(req: NextRequest) {
  const authError = checkApiSecret(req)
  if (authError) return authError

  const input = dispatch.safeParse(await req.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: 'Invalid workflow parameters' }, { status: 400 })

  const token = process.env.GITHUB_TOKEN
  if (!token) return NextResponse.json({ error: 'Dispatch unavailable' }, { status: 503 })
  if (!(await checkRateLimit('dispatch', 'global', 2))) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const inputs = Object.fromEntries(Object.entries(input.data).map(([key, value]) => [key, String(value)]))
  try {
    const response = await fetch(
      'https://api.github.com/repos/nanofaradcap/pokemon-tcg-watchlist/actions/workflows/daily-refresh.yml/dispatches',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'pokemon-tcg-watchlist',
        },
        body: JSON.stringify({ ref: 'main', inputs }),
      },
    )
    if (response.ok) return NextResponse.json({ success: true, parameters: input.data })
    console.error('Workflow dispatch failed:', response.status)
  } catch {
    console.error('Workflow dispatch unavailable')
  }
  return NextResponse.json({ success: false, error: 'Workflow dispatch failed' }, { status: 502 })
}
