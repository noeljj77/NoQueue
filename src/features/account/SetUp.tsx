import { LoaderCircle } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/AuthProvider'
import { UserAvatar } from '@/components/layout/UserMenu'
import { useSaveProfile } from '@/features/social/queries'
import type { ProfileRow } from './queries'
import { suggestUsername, tidyUsername, usernameProblem } from './username'
import { UsernameField } from './UsernameField'

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/**
 * First visit: choose how you appear. Nothing from Google is used unless it's
 * kept here, and nobody can find the account until this is done.
 */
export function SetUp({ profile }: { profile: ProfileRow }) {
  const { user } = useAuth()
  const id = useId()
  const save = useSaveProfile()
  const google = user?.user_metadata ?? {}
  const firstName = text(google.full_name || google.name).split(/\s+/)[0] ?? ''
  const photo = text(google.avatar_url || google.picture)
  const usablePhoto = photo.startsWith('https://') ? photo : null

  const isNew = profile.display_name === 'New viewer'
  const [name, setName] = useState(isNew ? firstName : profile.display_name)
  const [username, setUsername] = useState(() => suggestUsername(firstName))
  const [usePhoto, setUsePhoto] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const handle = tidyUsername(username)
    if (!name.trim()) return setError('Add a name.')
    const problem = usernameProblem(handle)
    if (problem) return setError(`Username: ${problem}`)
    setError(null)
    save.mutate(
      {
        display_name: name.trim(),
        username: handle,
        is_set_up: true,
        // A new account has no photo; an existing one keeps its own.
        ...(usePhoto && usablePhoto ? { avatar_url: usablePhoto } : {}),
      },
      { onError: (e) => setError(e.message) },
    )
  }

  return (
    <div className="mx-auto max-w-md py-6 sm:py-12">
      <h1 className="font-display text-4xl leading-tight">How should you appear?</h1>
      <p className="text-muted-foreground mt-3 leading-relaxed">
        Friends find you by username. You can change all of this whenever you like.
      </p>
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <UsernameField value={username} onChange={setUsername} current={profile.username} />
        {usablePhoto && !profile.avatar_url && (
          <div className="bg-card flex items-center gap-4 rounded-2xl border p-4">
            <UserAvatar name={name || '?'} src={usePhoto ? usablePhoto : null} />
            <Label htmlFor={`${id}-photo`} className="flex-1 text-[0.9375rem] font-medium">
              Use my Google photo
            </Label>
            <Switch id={`${id}-photo`} checked={usePhoto} onCheckedChange={setUsePhoto} />
          </div>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={save.isPending} className="justify-self-start">
          {save.isPending && (
            <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
          )}
          Continue
        </Button>
      </form>
    </div>
  )
}
