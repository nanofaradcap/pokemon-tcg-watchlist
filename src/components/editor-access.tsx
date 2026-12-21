'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export const editorHeaders = { 'x-watchlist-request': '1' }

interface EditorAccessProps {
  editing: boolean
  onChange: (editing: boolean) => void
}

export function EditorAccess({ editing, onChange }: EditorAccessProps) {
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/editor', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const session = response.ok && await response.json()
        if (!controller.signal.aborted) onChange(session?.editing === true)
      })
      .catch(() => {}) // A failed status check leaves the watchlist read-only.
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [onChange])

  async function changeSession(password?: string) {
    setBusy(true)
    try {
      const response = await fetch('/api/editor', {
        method: password === undefined ? 'DELETE' : 'POST',
        headers: { ...editorHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(password),
        redirect: 'error',
      })
      if (!response.ok) {
        if (response.status === 401) throw new Error('Incorrect editor key')
        if (response.status === 429) throw new Error('Too many attempts. Try again in a minute.')
        if (response.status === 503) throw new Error('Editing is disabled on this site')
        throw new Error('Could not change editing access')
      }
      onChange((await response.json()).editing === true)
      setShowForm(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change editing access')
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return <Button variant="outline" disabled={busy} onClick={() => changeSession()}>Lock editing</Button>
  }
  if (!showForm) {
    return <Button variant="outline" disabled={busy} onClick={() => setShowForm(true)}>Edit watchlist</Button>
  }
  return (
    <form
      method="post"
      className="flex flex-wrap gap-2 items-center"
      onSubmit={(event) => {
        event.preventDefault()
        const input = event.currentTarget.querySelector('input')!
        void changeSession(input.value)
        input.value = ''
      }}
    >
      <Input
        type="password"
        required
        autoComplete="current-password"
        aria-label="Editor key"
        placeholder="Editor key"
        maxLength={256}
        disabled={busy}
        className="flex-1 min-w-36"
      />
      <Button type="submit" disabled={busy}>Unlock</Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => setShowForm(false)}>Cancel</Button>
    </form>
  )
}
