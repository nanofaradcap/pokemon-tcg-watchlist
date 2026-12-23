'use client'

import { useEffect, useState } from 'react'
import { getProfilePreference, profiles, setProfile, type ListScope } from '../lib/profile-storage'
import { ProfilePills } from './profile-pills'
import { WatchlistSkeleton } from './skeleton-loading'
import { Watchlist } from './watchlist'

interface WatchlistWrapperProps {
  scope: ListScope
  initialProfile?: string
}

export function WatchlistWrapper({ scope, initialProfile }: WatchlistWrapperProps) {
  // The first browser render must match the server. The static work page waits
  // for storage before starting any fetch, including for its default profile.
  const [profile, selectProfile] = useState(initialProfile)
  useEffect(() => {
    const saved = getProfilePreference(scope)
    selectProfile(saved)
    setProfile(scope, saved)
  }, [scope])

  function handleSelect(next: string) {
    selectProfile(next)
    setProfile(scope, next)
  }

  return (
    <main className="container mx-auto min-h-screen px-4 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Pokémon TCG Watchlist{scope === 'work' ? ' - Work' : ''}
          </h1>
          <p className="text-muted-foreground mt-2">
            Track Pokémon card prices from TCGplayer and PriceCharting
          </p>
        </div>
        <ProfilePills profiles={profiles[scope]} selected={profile ?? profiles[scope][0]} onSelect={handleSelect} />
      </div>
      {profile ? <Watchlist key={profile} profile={profile} /> : <WatchlistSkeleton />}
    </main>
  )
}
