'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { TCGPLAYER_AFFILIATE_DISCLOSURE } from '../lib/affiliate-links'
import { parseCardUrl } from '../lib/card-url'
import { selectCards, type CardSort, type WatchlistCard } from '../lib/watchlist'
import { CardItem } from './card-item'
import { cardGridClass, WatchlistSkeleton } from './skeleton-loading'
import { Button } from './ui/button'
import { Input } from './ui/input'

// This public header preserves the existing API contract. It is not user authentication.
const API_SECRET_HEADERS: Record<string, string> = process.env.NEXT_PUBLIC_API_SECRET
  ? { 'x-api-secret': process.env.NEXT_PUBLIC_API_SECRET }
  : {}

async function requestCards(path: string, options: RequestInit, fallback: string) {
  const response = await fetch(path, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = Array.isArray(body?.details) ? body.details[0]?.message : body?.details
    throw new Error(detail || body?.error || fallback)
  }
  return response.json()
}

function AddCardForm({ profile, onAdded }: { profile: string; onAdded: () => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const client = useQueryClient()
  const add = useMutation({
    mutationFn: (url: string) => requestCards('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...API_SECRET_HEADERS },
      body: JSON.stringify({ url, profile }),
    }, 'Failed to add card'),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['cards', profile] })
      setUrl('')
      onAdded()
      toast.success(`Card added to ${profile}’s watchlist`)
    },
    onError: (error: Error) => setError(error.message),
  })

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!url.trim() || add.isPending) return
    try {
      parseCardUrl(url)
    } catch {
      setError('Use an HTTPS link to a TCGplayer product or a PriceCharting card.')
      return
    }
    setError('')
    add.mutate(url.trim())
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex gap-2">
        <Input
          type="url"
          aria-label="Card URL"
          aria-invalid={!!error}
          aria-describedby={error ? 'add-error' : undefined}
          placeholder="Paste TCGplayer or PriceCharting URL here..."
          value={url}
          onChange={(event) => {
            setUrl(event.target.value)
            setError('')
          }}
          className="flex-1"
          disabled={add.isPending}
        />
        <Button type="submit" disabled={add.isPending || !url.trim()}>
          {add.isPending ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Add Card
        </Button>
      </div>
      {error && <p id="add-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  )
}

export function Watchlist({ profile }: { profile: string }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<CardSort>({ key: 'name', direction: 'asc' })
  const [now, setNow] = useState<number | null>(null)
  const client = useQueryClient()

  useEffect(() => {
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(interval)
  }, [])

  const { data, error, refetch, isFetching } = useQuery<WatchlistCard[]>({
    queryKey: ['cards', profile],
    queryFn: ({ signal }) => requestCards(
      `/api/cards?profile=${encodeURIComponent(profile)}`,
      { cache: 'no-store', signal },
      'Failed to fetch cards',
    ),
  })

  const { mutate: remove, isPending: deleting } = useMutation({
    mutationFn: (id: string) => requestCards(`/api/cards?${new URLSearchParams({ id, profile })}`, {
      method: 'DELETE',
      headers: API_SECRET_HEADERS,
    }, 'Failed to delete card'),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['cards', profile] })
      toast.success(`Card removed from ${profile}’s watchlist`)
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const handleDelete = useCallback((card: WatchlistCard) => {
    if (confirm(`Remove ${card.name} from ${profile}’s watchlist?`)) remove(card.id)
  }, [profile, remove])

  const cards = useMemo(() => selectCards(data ?? [], search, sort), [data, search, sort])

  function toggleSort(key: CardSort['key']) {
    setSort((previous) => ({
      key,
      direction: previous.key === key && previous.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  if (!data && !error) return <WatchlistSkeleton />

  const warning = error && (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border rounded-lg p-4 text-sm">
      <div>
        <p className="text-destructive font-medium">
          {data ? 'Refresh failed. Showing the last saved cards.' : 'Failed to load cards'}
        </p>
        <p className="text-muted-foreground">{error.message}</p>
      </div>
      <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
        <RefreshCw className="size-4" /> Retry
      </Button>
    </div>
  )
  if (!data) return warning

  return (
    <div className="space-y-6">
      {warning}
      <AddCardForm profile={profile} onAdded={() => setSearch('')} />
      <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        {TCGPLAYER_AFFILIATE_DISCLOSURE}
      </div>

      {data.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <div className="relative w-full sm:flex-1 sm:max-w-sm">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search cards"
              placeholder="Search by name, set, or number"
              className="pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <span role="status" className="text-muted-foreground tabular-nums">
            {search.trim() && `${cards.length} of `}{data.length} {data.length === 1 ? 'card' : 'cards'}
          </span>
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-muted-foreground">Sort by</span>
            {(['name', 'price'] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={sort.key === key}
                className="flex items-center gap-1 px-2 py-2 rounded-md hover:bg-accent aria-pressed:bg-muted"
                onClick={() => toggleSort(key)}
              >
                {key === 'name' ? 'Name' : 'Price'}
                {sort.key === key && (
                  <>
                    <span aria-hidden className="text-xs">{sort.direction === 'asc' ? '▲' : '▼'}</span>
                    <span className="sr-only">{sort.direction === 'asc' ? ' ascending' : ' descending'}</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {data.length === 0 ? (
        <div className="text-center py-12 border rounded-lg">
          <p className="text-muted-foreground">No cards in your watchlist yet.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Add a TCGplayer or PriceCharting URL above to get started.
          </p>
        </div>
      ) : cards.length === 0 ? (
        <div className="text-center py-12 border rounded-lg">
          <p>No cards match your search.</p>
          <Button variant="outline" className="mt-3" onClick={() => setSearch('')}>Clear search</Button>
        </div>
      ) : (
        <div className={cardGridClass}>
          {cards.map((card, index) => (
            <CardItem key={card.id} card={card} priority={index < 6} now={now} deleting={deleting} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  )
}
