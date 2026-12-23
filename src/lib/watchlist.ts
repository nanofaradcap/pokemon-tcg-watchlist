import type { CardImageData } from './card-images'

export interface WatchlistCard extends CardImageData {
  setDisplay?: string
  No?: string
  marketPrice?: number
  ungradedPrice?: number
  grade9Price?: number
  grade10Price?: number
  // Server rendering can pass Date objects. The API and Redis return ISO strings.
  lastCheckedAt?: string | Date
  priceUpdatedAt?: string | Date | null
}

export type CardSort = { key: 'name' | 'price'; direction: 'asc' | 'desc' }

const nameOrder = new Intl.Collator('en-US')

export function selectCards(cards: WatchlistCard[], search: string, sort: CardSort) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = terms.length ? cards.filter((card) => {
    const text = `${card.name} ${card.setDisplay ?? ''} #${card.No ?? ''}`.toLowerCase()
    return terms.every((term) => text.includes(term))
  }) : [...cards]

  const direction = sort.direction === 'asc' ? 1 : -1
  return matches.sort((a, b) => {
    if (sort.key === 'name') return nameOrder.compare(a.name, b.name) * direction
    // Prefer the ungraded price for merged cards. Missing prices always come last.
    const left = a.ungradedPrice ?? a.marketPrice
    const right = b.ungradedPrice ?? b.marketPrice
    if (left == null) return right == null ? 0 : 1
    if (right == null) return -1
    return (left - right) * direction
  })
}

const initialDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const localDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

export function formatLastUpdated(value: WatchlistCard['priceUpdatedAt'], now: number | null) {
  if (!value) return 'not yet synced'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'not yet synced'
  // Use a deterministic calendar date until hydration completes.
  if (now === null) return initialDate.format(date)
  const minutes = Math.floor((now - date.getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d ago`
  return localDate.format(date)
}
