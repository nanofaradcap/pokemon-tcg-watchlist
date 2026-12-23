import { memo } from 'react'
import { ExternalLink, MoreHorizontal, Trash2 } from 'lucide-react'
import { buildTcgplayerAffiliateUrl, isTcgplayerDestinationUrl } from '../lib/affiliate-links'
import { getPriceChartingSourceUrl } from '../lib/card-images'
import { formatLastUpdated, type WatchlistCard } from '../lib/watchlist'
import { CardImage } from './card-image'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'

const formatPrice = (price?: number) => {
  if (price === null || price === undefined) return '—'
  return `$${price.toFixed(2)}`
}
const PriceLink = ({ label, price, url, sponsored = false }: { label: string; price?: number; url?: string; sponsored?: boolean }) => {
  const priceText = formatPrice(price)
  if (url && price !== null && price !== undefined) {
    return (
      <div className="flex-1">
        <div className="text-xs text-muted-foreground mb-1">{label}</div>
        <a
          href={url}
          target="_blank"
          rel={sponsored ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
          className="text-xl md:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 hover:underline block"
        >
          {priceText}
        </a>
      </div>
    )
  }
  return (
    <div className="flex-1">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="text-xl md:text-2xl font-bold font-mono">
        {priceText}
      </div>
    </div>
  )
}

const PriceDisplay = ({ card, tcgUrl, priceChartingUrl }: { card: WatchlistCard; tcgUrl?: string; priceChartingUrl?: string }) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-3 md:gap-4">
        <PriceLink label="TCG Price" price={card.marketPrice} url={tcgUrl} sponsored />
        <PriceLink label="Ungraded" price={card.ungradedPrice} url={priceChartingUrl} />
      </div>
      <div className="hidden lg:flex gap-2">
        <div className="flex-1 text-center px-2 py-1 bg-muted rounded">
          <div className="text-xs text-muted-foreground">Grade 9</div>
          <div className="text-sm font-mono font-semibold">
            {formatPrice(card.grade9Price)}
          </div>
        </div>
        <div className="flex-1 text-center px-2 py-1 bg-muted rounded">
          <div className="text-xs text-muted-foreground">Grade 10</div>
          <div className="text-sm font-mono font-semibold">
            {formatPrice(card.grade10Price)}
          </div>
        </div>
      </div>
    </div>
  )
}

interface CardItemProps {
  card: WatchlistCard
  priority: boolean
  deleting: boolean
  onDelete: (card: WatchlistCard) => void
  now: number | null
}

export const CardItem = memo(function CardItem({ card, priority, deleting, onDelete, now }: CardItemProps) {
  const tcgUrl = [card.url, ...(card.mergedUrls ?? [])].find(isTcgplayerDestinationUrl)
  const affiliateTcgUrl = buildTcgplayerAffiliateUrl(tcgUrl)
  const priceChartingUrl = getPriceChartingSourceUrl(card)
  // Cached responses from before price-level dates were introduced omit this field.
  const updated = card.priceUpdatedAt === undefined ? card.lastCheckedAt : card.priceUpdatedAt

  return (
    <div className="border rounded-lg p-3 md:p-4 space-y-3 bg-card flex flex-col h-full">
      {/* Name Row - Compact */}
      <div className="font-medium min-h-[2.5rem] flex flex-col gap-1">
        <span className="text-blue-600 dark:text-blue-400 break-words text-sm md:text-base">{card.name}</span>
        {(card.setDisplay || card.No) && (
          <div
            className="text-xs text-muted-foreground flex items-center gap-2 truncate w-full"
            title={`${card.setDisplay || ''}${card.setDisplay && card.No ? ' • ' : ''}${card.No ? `#${card.No}` : ''}`}
          >
            {card.setDisplay && <span className="truncate">{card.setDisplay}</span>}
            {card.setDisplay && card.No && <span className="shrink-0">•</span>}
            {card.No && <span className="shrink-0">#{card.No}</span>}
          </div>
        )}
      </div>

      {/* Large Image - Responsive sizing */}
      <div className="w-full aspect-square rounded-md overflow-hidden bg-muted">
        <CardImage card={card} priority={priority} />
      </div>

      {/* Prominent Pricing Section */}
      <PriceDisplay card={card} tcgUrl={affiliateTcgUrl} priceChartingUrl={priceChartingUrl} />

      {/* Actions Footer - Compact */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t mt-auto">
        <span className="text-xs text-muted-foreground" title="Oldest listed price update">
          {formatLastUpdated(updated, now)}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {affiliateTcgUrl ? (
            <Button asChild variant="outline" size="sm" className="h-8 px-2 md:px-3">
              <a
                href={affiliateTcgUrl}
                target="_blank"
                rel="sponsored noopener noreferrer"
                aria-label={`View ${card.name} on TCGplayer`}
              >
                <ExternalLink className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">TCGplayer</span>
              </a>
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 md:h-9 md:w-auto md:px-3 p-0" aria-label={`More actions for ${card.name}`} title="More actions">
                <MoreHorizontal className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">More</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => onDelete(card)}
                disabled={deleting}
                className="text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  )
})
