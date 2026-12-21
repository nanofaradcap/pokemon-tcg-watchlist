export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { cardService } from '@/lib/card-service'
import { checkApiSecret } from '@/lib/api-auth'
import { Profiles } from '@/lib/card-validation'

const RefreshSchema = z.object({
  cardIds: z.array(z.string().min(1).max(128)).min(1).max(100).optional(),
  profile: z.enum(Profiles),
})

export async function POST(req: NextRequest) {
  const authError = checkApiSecret(req)
  if (authError) return authError

  const parsed = RefreshSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid refresh request' }, { status: 400 })

  try {
    const { cardIds, profile } = parsed.data
    const cards = await cardService.getCardsForProfile(profile)
    const owned = new Set(cards.map(card => card.id))
    const requested = cardIds ? new Set(cardIds) : owned
    for (const id of requested) {
      if (!owned.has(id)) return NextResponse.json({ error: 'Card not in profile' }, { status: 400 })
    }

    const results = []
    for (const cardId of requested) {
      try {
        results.push({ success: true, card: await cardService.refreshCard(cardId) })
      } catch {
        results.push({ success: false, cardId, error: 'Failed to refresh card' })
      }
    }
    const successful = results.filter(result => result.success).length
    return NextResponse.json({
      success: true,
      results,
      summary: { total: results.length, successful, failed: results.length - successful },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to refresh cards' }, { status: 500 })
  }
}
