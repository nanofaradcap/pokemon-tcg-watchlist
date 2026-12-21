export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { scrapeWithPuppeteer } from '@/lib/puppeteer-scraping'
import { checkRateLimit, requestAddress } from '@/lib/rate-limit'
import { parseCardUrl } from '@/lib/card-url'
import { cardUrlSchema } from '@/lib/card-validation'
import { checkApiSecret } from '@/lib/api-auth'

const BodySchema = z.object({
  url: cardUrlSchema,
})

export async function POST(req: NextRequest) {
  const authError = checkApiSecret(req)
  if (authError) return authError

  try {
    // Rate limiting
    const ip = requestAddress(req)
    if (!(await checkRateLimit('scrape', ip, 10))) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await req.json()
    const { url } = BodySchema.parse(body)

    const source = parseCardUrl(url)
    if (source.sourceType !== 'tcgplayer') {
      return NextResponse.json({ error: 'Invalid TCGplayer URL format' }, { status: 400 })
    }
    const productId = source.productId

    return NextResponse.json(await scrapeWithPuppeteer(source.url, productId))
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Scraping failed')
    return NextResponse.json(
      { error: 'Failed to scrape product data' },
      { status: 500 }
    )
  }
}
