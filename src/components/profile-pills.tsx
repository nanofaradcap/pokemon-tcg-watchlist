import { Button } from './ui/button'

interface ProfilePillsProps {
  profiles: readonly string[]
  selected: string
  onSelect: (profile: string) => void
}

export function ProfilePills({ profiles, selected, onSelect }: ProfilePillsProps) {
  return (
    <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Watchlist profile">
      {profiles.map((profile) => (
        <Button
          key={profile}
          type="button"
          variant={profile === selected ? 'default' : 'outline'}
          onClick={() => onSelect(profile)}
          aria-pressed={profile === selected}
        >
          {profile}
        </Button>
      ))}
    </div>
  )
}
