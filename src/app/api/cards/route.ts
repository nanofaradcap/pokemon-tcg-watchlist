export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0 // Disable Next.js route cache

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { cardService } from '@/lib/card-service'
import { checkCardWrite } from '@/lib/api-auth'
import { checkRateLimit, requestAddress } from '@/lib/rate-limit'
import { cardUrlSchema, Profiles } from '@/lib/card-validation'

type Profile = typeof Profiles[number]

const AddCardSchema = z.object({
  url: cardUrlSchema,
  profile: z.enum(Profiles),
})

// GET /api/cards - Get all cards for a profile
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const profile = searchParams.get('profile') as Profile

    if (!profile || !Profiles.includes(profile)) {
      return NextResponse.json(
        { error: 'Invalid or missing profile' },
        { status: 400 }
      )
    }

    const cards = await cardService.getCardsForProfile(profile)
    return NextResponse.json(cards)
  } catch (error) {
    console.error('Error fetching cards:', error)
    return NextResponse.json(
      { error: 'Failed to fetch cards' },
      { status: 500 }
    )
  }
}

// POST /api/cards - Add a new card
export async function POST(req: NextRequest) {
  const authError = checkCardWrite(req)
  if (authError) return authError

  try {
    if (!(await checkRateLimit('add-card', requestAddress(req), 15))) {
      return NextResponse.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 })
    }
    const body = await req.json()
    const { url, profile } = AddCardSchema.parse(body)

    const card = await cardService.addCard(url, profile)
    return NextResponse.json(card)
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

    console.error('Error adding card')
    return NextResponse.json(
      { error: 'Failed to add card' },
      { status: 500 }
    )
  }
}


// DELETE /api/cards - Delete a card
export async function DELETE(req: NextRequest) {
  const authError = checkCardWrite(req)
  if (authError) return authError

  try {
    const { searchParams } = new URL(req.url)
    const cardId = searchParams.get('id')
    const profile = searchParams.get('profile') as Profile

    if (!cardId || !profile || !Profiles.includes(profile)) {
      return NextResponse.json(
        { error: 'Missing card ID or profile' },
        { status: 400 }
      )
    }

    await cardService.deleteCard(cardId, profile)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting card:', error)
    return NextResponse.json(
      { error: 'Failed to delete card' },
      { status: 500 }
    )
  }
}
