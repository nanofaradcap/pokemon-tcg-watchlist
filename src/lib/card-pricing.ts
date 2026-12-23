const priceFields = {
  market: 'marketPrice',
  ungraded: 'ungradedPrice',
  grade7: 'grade7Price',
  grade8: 'grade8Price',
  grade9: 'grade9Price',
  grade95: 'grade95Price',
  grade10: 'grade10Price',
} as const

type PriceType = keyof typeof priceFields
type PriceField = typeof priceFields[PriceType]
export type Pricing = Partial<Record<PriceField, number>>

const priceTypes = Object.keys(priceFields) as PriceType[]
export const displayedPriceTypes = ['market', 'ungraded', 'grade9', 'grade10'] as const

function validPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

export function extractPrices(data: Record<string, unknown>) {
  return priceTypes.flatMap(priceType => {
    const price = data[priceFields[priceType]]
    return validPrice(price) ? [{ priceType, price }] : []
  })
}

export function priceUpsert(sourceId: string, { priceType, price }: { priceType: PriceType; price: number }) {
  return {
    where: { sourceId_priceType: { sourceId, priceType } },
    update: { price },
    create: { sourceId, priceType, price },
  }
}

export interface PriceSource {
  sourceType: string
  prices: readonly { priceType: string; price: number | { toNumber(): number }; updatedAt: Date }[]
}

// Pick each price independently. A missing or invalid preferred quote must
// still allow a valid quote from the other source, in either database order.
export function selectPricing(sources: readonly PriceSource[]) {
  const pricing: Pricing = {}
  const dates: Partial<Record<PriceType, Date>> = {}
  for (const source of sources) {
    for (const quote of source.prices) {
      if (!Object.hasOwn(priceFields, quote.priceType)) continue
      const type = quote.priceType as PriceType
      const field = priceFields[type]
      const preferred = type === 'market' ? 'tcgplayer' : 'pricecharting'
      if (pricing[field] !== undefined && source.sourceType !== preferred) continue
      const value = typeof quote.price === 'number' ? quote.price : quote.price.toNumber()
      if (!validPrice(value)) continue
      pricing[field] = value
      dates[type] = quote.updatedAt
    }
  }

  // A fresh market price must not make an older graded price look new.
  let priceUpdatedAt: Date | null = null
  for (const type of displayedPriceTypes) {
    const date = dates[type]
    if (date && (!priceUpdatedAt || date < priceUpdatedAt)) priceUpdatedAt = date
  }
  return { pricing, priceUpdatedAt }
}
