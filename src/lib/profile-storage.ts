export const profiles = {
  home: ['Chen', 'Tiff', 'Pho', 'Ying'],
  work: ['Tiff', 'Candice', 'Rachel', 'Roxanne', 'Connor'],
} as const

export type ListScope = keyof typeof profiles
export const profileKeys = { home: 'watchlist:profile', work: 'watchlist:work:profile' }

export function validProfile(scope: ListScope, value?: string | null): string | undefined {
  if (!value) return
  try {
    const decoded = decodeURIComponent(value)
    return profiles[scope].find((profile) => profile === decoded)
  } catch {
    return undefined
  }
}

function readPreference(scope: ListScope, key: string) {
  try {
    const stored = validProfile(scope, window.localStorage.getItem(key))
    if (stored) return stored
  } catch {
    // Storage and cookies may be blocked independently.
  }
  try {
    const cookie = document.cookie.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(key + '='))
    return validProfile(scope, cookie?.slice(key.length + 1))
  } catch {
    return undefined
  }
}

export function getProfilePreference(scope: ListScope): string {
  const saved = readPreference(scope, profileKeys[scope])
  // Older versions used one key for both pages. Migrate an existing work selection once.
  const legacy = !saved && scope === 'work' ? readPreference(scope, profileKeys.home) : undefined
  return saved ?? legacy ?? profiles[scope][0]
}

export function setProfile(scope: ListScope, profile: string) {
  const key = profileKeys[scope]
  try {
    window.localStorage.setItem(key, profile)
  } catch {
    // Still try the cookie so the server can prefetch the selected list.
  }
  try {
    document.cookie = `${key}=${encodeURIComponent(profile)}; path=/; max-age=31536000; SameSite=Lax`
  } catch {
    // The selection is usable in memory even with all storage disabled.
  }
}
