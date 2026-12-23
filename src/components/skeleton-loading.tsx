import { Skeleton } from './ui/skeleton'

export const cardGridClass = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 md:gap-6'

export function WatchlistSkeleton() {
  return (
    <div className="space-y-6" role="status">
      <span className="sr-only">Loading cards…</span>
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-9 w-full max-w-sm" />
      <div className={cardGridClass}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-lg border p-3 md:p-4 space-y-3">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-8 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  )
}
