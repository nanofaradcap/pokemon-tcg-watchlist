import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { exportCardsCsv } from '@/lib/card-export'
import { displayedPriceTypes } from '@/lib/card-pricing'
import { checkApiSecret } from '@/lib/api-auth'

// GET /api/export - Export cards as CSV
export async function GET(req: NextRequest) {
  const authError = checkApiSecret(req)
  if (authError) return authError

  try {
    const cards = await prisma.card.findMany({
      select: {
        id: true, name: true, imageUrl: true, setDisplay: true, No: true,
        sources: {
          select: {
            sourceType: true, url: true, productId: true,
            prices: {
              where: { priceType: { in: [...displayedPriceTypes] } },
              select: { priceType: true, price: true, updatedAt: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return new NextResponse(exportCardsCsv(cards), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment; filename="pokemon-cards.csv"'
      }
    })
  } catch (error) {
    console.error('Error exporting CSV:', error)
    return NextResponse.json(
      { error: 'Failed to export CSV' },
      { status: 500 }
    )
  }
}
