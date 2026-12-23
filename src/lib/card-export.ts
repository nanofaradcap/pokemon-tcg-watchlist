import { buildImageCandidates } from './card-images'
import { selectPricing, type PriceSource } from './card-pricing'

interface ExportCard {
  id: string
  name: string
  imageUrl: string | null
  setDisplay: string | null
  No: string | null
  sources: (PriceSource & { url: string; productId: string | null })[]
}

const headers = [
  'Image', 'Card', 'Market Price', 'Ungraded Price', 'Grade 9 Price',
  'Grade 10 Price', 'Set (JP/EN)', 'No.', 'Sources',
]

function dollars(price?: number) {
  return price === undefined ? '—' : '$' + price.toFixed(2)
}

function csvField(value: string) {
  // Quoting alone does not keep spreadsheet apps from evaluating formula cells.
  const text = /^\s*[=+@-]/.test(value) ? "'" + value : value
  return '"' + text.replace(/"/g, '""') + '"'
}

export function exportCardsCsv(cards: ExportCard[]) {
  const rows = cards.map(card => {
    const { pricing } = selectPricing(card.sources)
    const tcg = card.sources.find(source => source.sourceType === 'tcgplayer')
    const [image] = buildImageCandidates({
      id: card.id,
      name: card.name,
      url: tcg?.url ?? '',
      productId: tcg?.productId ?? undefined,
      imageUrl: card.imageUrl ?? undefined,
    })
    return [
      image || '—', card.name, dollars(pricing.marketPrice), dollars(pricing.ungradedPrice),
      dollars(pricing.grade9Price), dollars(pricing.grade10Price), card.setDisplay || '—',
      card.No || '—', card.sources.map(source => source.sourceType).join(', '),
    ]
  })
  return [headers, ...rows].map(row => row.map(csvField).join(',')).join('\r\n')
}
