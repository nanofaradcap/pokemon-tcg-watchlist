import { cookies } from 'next/headers'
import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query'
import { WatchlistWrapper } from '@/components/watchlist-wrapper'
import { cardService } from '@/lib/card-service'
import { profileKeys, profiles, validProfile } from '@/lib/profile-storage'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const saved = (await cookies()).get(profileKeys.home)?.value
  const profile = validProfile('home', saved) ?? profiles.home[0]
  const client = new QueryClient()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const cards = await Promise.race([
      cardService.getCardsForProfile(profile),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Card prefetch timed out')), 8000)
      }),
    ])
    client.setQueryData(['cards', profile], cards)
  } catch {
    // Leave the cache empty so the browser can retry on mount.
  } finally {
    clearTimeout(timer)
  }

  return (
    <HydrationBoundary state={dehydrate(client)}>
      <WatchlistWrapper scope="home" initialProfile={profile} />
    </HydrationBoundary>
  )
}
