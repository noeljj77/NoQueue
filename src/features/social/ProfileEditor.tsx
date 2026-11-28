import {
  ArrowDown,
  ArrowUp,
  Eye,
  ImagePlus,
  LoaderCircle,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { UserAvatar } from '@/components/layout/UserMenu'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useMyProfile, type ProfileRow } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMyLibrary, type LibraryEntry } from '@/features/library/queries'
import { kindLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  ACCENT_COLORS,
  ACCENTS,
  moveItem,
  readLayout,
  SECTION_LABELS,
  STAT_KEYS,
  STAT_LABELS,
  writeLayout,
  type ProfileLayout,
  type SectionId,
} from './layout'
import { useProfileContent, useSaveProfile, useSetFavorites, type ProfilePatch } from './queries'
import { imageProblem, removeProfileImage, uploadProfileImage } from './upload'

/** Settings › Profile: identity, images, accent, sections, Top 10. */
export function ProfileEditor() {
  const profile = useMyProfile()

  if (profile.isPending) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading your profile">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    )
  }
  if (profile.isError)
    return <ErrorState message={profile.error.message} onRetry={() => void profile.refetch()} />

  const row = profile.data
  return (
    <div className="max-w-3xl space-y-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-muted-foreground text-sm">
            <Link to="/settings" className="hover:underline">
              Settings
            </Link>{' '}
            / Profile
          </p>
          <h1 className="font-display mt-1 text-4xl sm:text-5xl">Your profile</h1>
        </div>
        <Button asChild variant="outline">
          <Link to={`/profile/${row.username}?as=visitor`}>
            <Eye data-icon="inline-start" aria-hidden />
            View as others see it
          </Link>
        </Button>
      </header>
      <IdentityForm key={row.updated_at} row={row} />
      <ImagesSection row={row} />
      <AccentSection row={row} />
      <LayoutSection row={row} />
      <TopTenSection />
    </div>
  )
}

function Panel({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  const id = `profile-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-display text-2xl">
        {title}
      </h2>
      {description && (
        <p className="text-muted-foreground mt-1 max-w-xl text-sm leading-relaxed">{description}</p>
      )}
      <div className="bg-card mt-4 rounded-2xl border">{children}</div>
    </section>
  )
}

const USERNAME = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/

function IdentityForm({ row }: { row: ProfileRow }) {
  const [displayName, setDisplayName] = useState(row.display_name)
  const [username, setUsername] = useState(row.username)
  const [bio, setBio] = useState(row.bio ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveProfile()
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = displayName.trim()
    const handle = username.trim().toLowerCase()
    if (!name) return setError('Add a display name.')
    if (!USERNAME.test(handle))
      return setError('Usernames are 3–24 lowercase letters, digits, dots or underscores.')
    setError(null)
    save.mutate(
      { display_name: name, username: handle, bio: bio.trim() || null },
      {
        onSuccess: () => toast.success('Profile saved'),
        onError: (e) => setError(e.message),
      },
    )
  }

  return (
    <Panel title="Name and bio">
      <form onSubmit={submit} noValidate className="grid gap-5 p-5">
        <div className="grid gap-5 min-[520px]:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-name`}>Display name</Label>
            <Input
              id={`${id}-name`}
              value={displayName}
              maxLength={60}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-username`}>Username</Label>
            <div className="relative">
              <span
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm"
              >
                @
              </span>
              <Input
                id={`${id}-username`}
                value={username}
                maxLength={24}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                className="pl-7"
                aria-describedby={`${id}-username-hint`}
              />
            </div>
            <p id={`${id}-username-hint`} className="text-muted-foreground text-xs">
              Your profile lives at /profile/{username || 'username'}.
            </p>
          </div>
        </div>
        <div className="grid gap-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor={`${id}-bio`}>Bio</Label>
            <span className="text-muted-foreground text-xs tabular-nums">{bio.length}/300</span>
          </div>
          <textarea
            id={`${id}-bio`}
            rows={3}
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="What you watch, what you love, what you’re working through"
            className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
          />
        </div>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <div>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && (
              <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
            )}
            Save
          </Button>
        </div>
      </form>
    </Panel>
  )
}

function ImagesSection({ row }: { row: ProfileRow }) {
  const { user } = useAuth()
  const save = useSaveProfile()
  const [busy, setBusy] = useState<'avatar' | 'banner' | null>(null)
  const [picking, setPicking] = useState(false)
  const avatarInput = useRef<HTMLInputElement>(null)
  const bannerInput = useRef<HTMLInputElement>(null)

  async function upload(kind: 'avatar' | 'banner', file: File | undefined) {
    if (!file || !user) return
    const problem = imageProblem(file)
    if (problem) return toast.error(problem)
    setBusy(kind)
    try {
      const url = await uploadProfileImage(user.id, kind, file)
      const previous = kind === 'avatar' ? row.avatar_url : row.banner_url
      await save.mutateAsync(kind === 'avatar' ? { avatar_url: url } : { banner_url: url })
      void removeProfileImage(previous)
      toast.success(kind === 'avatar' ? 'Photo updated' : 'Banner updated')
    } catch (e) {
      toast.error('Couldn’t upload that image', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(null)
    }
  }

  async function clear(kind: 'avatar' | 'banner') {
    const previous = kind === 'avatar' ? row.avatar_url : row.banner_url
    try {
      await save.mutateAsync(kind === 'avatar' ? { avatar_url: null } : { banner_url: null })
      void removeProfileImage(previous)
    } catch (e) {
      toast.error('Couldn’t remove it', { description: e instanceof Error ? e.message : String(e) })
    }
  }

  async function applyBackdrop(url: string) {
    setPicking(false)
    const previous = row.banner_url
    try {
      await save.mutateAsync({ banner_url: url })
      void removeProfileImage(previous)
      toast.success('Banner updated')
    } catch (e) {
      toast.error('Couldn’t set the banner', {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  return (
    <Panel
      title="Photo and banner"
      description="JPEG, PNG or WebP up to 3 MB. Anyone with the link can load these images, so skip anything you’d rather keep private."
    >
      <div className="divide-y">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar name={row.display_name} src={row.avatar_url} className="size-16" />
            <p className="text-[0.9375rem] font-medium">Profile photo</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={avatarInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void upload('avatar', e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => avatarInput.current?.click()}
            >
              {busy === 'avatar' ? (
                <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
              ) : (
                <ImagePlus data-icon="inline-start" aria-hidden />
              )}
              Upload photo
            </Button>
            {row.avatar_url && (
              <Button variant="ghost" disabled={busy !== null} onClick={() => void clear('avatar')}>
                Remove
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-4 p-5">
          <p className="text-[0.9375rem] font-medium">Banner</p>
          <div className="bg-secondary relative aspect-[3/1] overflow-hidden rounded-xl">
            {row.banner_url ? (
              <img src={row.banner_url} alt="" className="size-full object-cover" />
            ) : (
              <p className="text-muted-foreground grid size-full place-items-center text-sm">
                No banner yet: a warm gradient stands in.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={bannerInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void upload('banner', e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => bannerInput.current?.click()}
            >
              {busy === 'banner' ? (
                <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
              ) : (
                <ImagePlus data-icon="inline-start" aria-hidden />
              )}
              Upload banner
            </Button>
            <Button variant="outline" disabled={busy !== null} onClick={() => setPicking(true)}>
              Use a backdrop from your library
            </Button>
            {row.banner_url && (
              <Button variant="ghost" disabled={busy !== null} onClick={() => void clear('banner')}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      {picking && <BackdropPicker onPick={applyBackdrop} onClose={() => setPicking(false)} />}
    </Panel>
  )
}

function BackdropPicker({
  onPick,
  onClose,
}: {
  onPick: (url: string) => void
  onClose: () => void
}) {
  const library = useMyLibrary()
  const options = (library.data ?? []).filter((e) => e.media.backdropUrl)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pick a backdrop</DialogTitle>
          <DialogDescription>Stills from titles in your library.</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
          {library.isPending ? (
            <Skeleton className="aspect-[3/1] w-full rounded-xl" />
          ) : options.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              None of your titles has a backdrop yet.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {options.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onPick(entry.media.backdropUrl as string)}
                    className="group block w-full text-left"
                  >
                    <img
                      src={entry.media.backdropUrl as string}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full rounded-lg object-cover transition-opacity group-hover:opacity-85"
                    />
                    <span className="mt-1.5 block truncate text-sm">{entry.media.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AccentSection({ row }: { row: ProfileRow }) {
  const save = useSaveProfile()
  return (
    <Panel title="Accent" description="Colours your profile’s buttons and highlights for visitors.">
      <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-3 p-5">
        {ACCENTS.map((accent) => {
          const selected = row.accent_theme === accent
          return (
            <button
              key={accent}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  { accent_theme: accent },
                  { onError: (e) => toast.error('Couldn’t save', { description: e.message }) },
                )
              }
              className={cn(
                'flex items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm transition-colors',
                selected ? 'border-foreground bg-secondary' : 'hover:bg-secondary/60',
              )}
            >
              <span
                aria-hidden
                className="size-6 rounded-full"
                style={{ backgroundColor: ACCENT_COLORS[accent].color }}
              />
              {ACCENT_COLORS[accent].label}
            </button>
          )
        })}
      </div>
    </Panel>
  )
}

function LayoutSection({ row }: { row: ProfileRow }) {
  const save = useSaveProfile()
  const [layout, setLayout] = useState<ProfileLayout>(() => readLayout(row.profile_layout))
  const [flags, setFlags] = useState({ stats: row.show_stats, activity: row.show_activity })
  const movable: SectionId[] = layout.sections.filter((s) => s !== 'hero')

  function persist(next: ProfileLayout, extra: ProfilePatch = {}) {
    const before = layout
    setLayout(next)
    save.mutate(
      { profile_layout: writeLayout(next), ...extra },
      {
        onError: (e) => {
          setLayout(before)
          toast.error('Couldn’t save the layout', { description: e.message })
        },
      },
    )
  }

  function move(section: SectionId, step: -1 | 1) {
    const order = moveItem(movable, movable.indexOf(section), step)
    persist({ ...layout, sections: ['hero', ...order] })
  }

  function toggle(section: SectionId, on: boolean) {
    // Activity and statistics are shared by their own switches, not the hidden list.
    if (section === 'stats' || section === 'activity') {
      const before = flags
      const next = { ...flags, [section]: on }
      setFlags(next)
      save.mutate(section === 'stats' ? { show_stats: on } : { show_activity: on }, {
        onError: (e) => {
          setFlags(before)
          toast.error('Couldn’t save', { description: e.message })
        },
      })
      return
    }
    const hidden = on ? layout.hidden.filter((h) => h !== section) : [...layout.hidden, section]
    persist({ ...layout, hidden })
  }

  function toggleStat(key: (typeof STAT_KEYS)[number], on: boolean) {
    const stats = on ? [...layout.stats, key] : layout.stats.filter((s) => s !== key)
    persist({ ...layout, stats: STAT_KEYS.filter((k) => stats.includes(k)) })
  }

  const isOn = (s: SectionId) =>
    s === 'stats' ? flags.stats : s === 'activity' ? flags.activity : !layout.hidden.includes(s)

  return (
    <Panel
      title="Sections"
      description="Order and show what your profile holds. Each title and collection still keeps its own Private, Followers or Public setting."
    >
      <ol className="divide-y">
        {movable.map((section, index) => (
          <li key={section} className="flex items-center gap-3 px-5 py-3">
            <div className="flex flex-col">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={index === 0}
                onClick={() => move(section, -1)}
                aria-label={`Move ${SECTION_LABELS[section]} up`}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={index === movable.length - 1}
                onClick={() => move(section, 1)}
                aria-label={`Move ${SECTION_LABELS[section]} down`}
              >
                <ArrowDown aria-hidden />
              </Button>
            </div>
            <div className="min-w-0 flex-1">
              <Label htmlFor={`section-${section}`} className="text-[0.9375rem] font-medium">
                {SECTION_LABELS[section]}
              </Label>
              {section === 'stats' && (
                <p className="text-muted-foreground text-xs">
                  Counts cover your whole library, private titles included.
                </p>
              )}
              {section === 'activity' && (
                <p className="text-muted-foreground text-xs">
                  Recent watches of titles each viewer may see. Notes stay private.
                </p>
              )}
            </div>
            <Switch
              id={`section-${section}`}
              checked={isOn(section)}
              onCheckedChange={(on) => toggle(section, on)}
            />
          </li>
        ))}
      </ol>
      {flags.stats && (
        <fieldset className="border-t p-5">
          <legend className="sr-only">Statistics to share</legend>
          <p className="mb-3 text-sm font-medium">Statistics to share</p>
          <div className="flex flex-wrap gap-2">
            {STAT_KEYS.map((key) => {
              const on = layout.stats.includes(key)
              return (
                <label
                  key={key}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm',
                    on && 'border-primary bg-primary/10',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => toggleStat(key, e.target.checked)}
                    className="accent-primary"
                  />
                  {STAT_LABELS[key]}
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
      <div className="flex items-center justify-between gap-4 border-t p-5">
        <div>
          <Label htmlFor="poster-wall" className="text-[0.9375rem] font-medium">
            Poster wall
          </Label>
          <p className="text-muted-foreground text-sm">
            Show shelves as dense grids of posters instead of rows with titles.
          </p>
        </div>
        <Switch
          id="poster-wall"
          checked={layout.posterWall}
          onCheckedChange={(on) => persist({ ...layout, posterWall: on })}
        />
      </div>
    </Panel>
  )
}

function TopTenSection() {
  const { user } = useAuth()
  const content = useProfileContent(user?.id ?? null)
  const library = useMyLibrary()
  const setFavorites = useSetFavorites()
  const [adding, setAdding] = useState(false)

  const entries = useMemo(() => new Map((library.data ?? []).map((e) => [e.id, e])), [library.data])
  const ids = content.data?.favorites ?? []
  const top = ids.flatMap((id) => entries.get(id) ?? [])

  function save(next: string[]) {
    setFavorites.mutate(next, {
      onError: (e) => toast.error('Couldn’t save your Top 10', { description: e.message }),
    })
  }

  return (
    <Panel
      title="Top 10"
      description="Your all-time favourites, in order. Visitors only see the ones whose entries they’re allowed to see."
    >
      {content.isPending || library.isPending ? (
        <div className="space-y-3 p-5" role="status" aria-label="Loading Top 10">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : (
        <>
          {top.length > 0 && (
            <ol className="divide-y">
              {top.map((entry, index) => (
                <li key={entry.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="font-display text-muted-foreground w-6 text-center text-xl tabular-nums">
                    {index + 1}
                  </span>
                  <Poster media={entry.media} fallbackTitle={false} className="w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <TitlePair media={entry.media} size="sm" truncate />
                    <p className="text-muted-foreground text-xs">
                      {[entry.media.releaseYear, kindLabel(entry.media)]
                        .filter(Boolean)
                        .join(' · ')}
                      {entry.visibility === 'private' && ' · Private entry (only you see it here)'}
                    </p>
                  </div>
                  <div className="flex items-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={index === 0 || setFavorites.isPending}
                      onClick={() => save(moveItem(ids, ids.indexOf(entry.id), -1))}
                      aria-label={`Move ${entry.media.title} up`}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={index === top.length - 1 || setFavorites.isPending}
                      onClick={() => save(moveItem(ids, ids.indexOf(entry.id), 1))}
                      aria-label={`Move ${entry.media.title} down`}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={setFavorites.isPending}
                      onClick={() => save(ids.filter((id) => id !== entry.id))}
                      aria-label={`Remove ${entry.media.title} from Top 10`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className={cn('p-5', top.length > 0 && 'border-t')}>
            <Button
              variant="outline"
              disabled={top.length >= 10 || setFavorites.isPending}
              onClick={() => setAdding(true)}
            >
              <Plus data-icon="inline-start" aria-hidden />
              {top.length >= 10 ? 'Top 10 is full' : 'Add a title'}
            </Button>
          </div>
        </>
      )}
      {adding && (
        <EntryPicker
          title="Add to your Top 10"
          entries={(library.data ?? []).filter((e) => !ids.includes(e.id))}
          onPick={(entry) => {
            setAdding(false)
            save([...ids, entry.id])
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </Panel>
  )
}

/** Searchable list of the user's library entries; picking one calls onPick. */
export function EntryPicker({
  title,
  entries,
  onPick,
  onClose,
  description = 'Titles from your library.',
}: {
  title: string
  entries: LibraryEntry[]
  onPick: (entry: LibraryEntry) => void
  onClose: () => void
  description?: string
}) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = needle
    ? entries.filter(
        (e) =>
          e.media.title.toLowerCase().includes(needle) ||
          (e.media.originalTitle ?? '').toLowerCase().includes(needle),
      )
    : entries
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter your library"
            aria-label="Filter your library"
            className="pl-9"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Clear filter"
              className="text-muted-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded p-1"
            >
              <X aria-hidden className="size-4" />
            </button>
          )}
        </div>
        <ul className="-mx-1 max-h-[50vh] overflow-y-auto px-1">
          {shown.length === 0 ? (
            <li className="text-muted-foreground py-8 text-center text-sm">
              {entries.length === 0 ? 'Nothing left to add.' : 'No titles match.'}
            </li>
          ) : (
            shown.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => onPick(entry)}
                  className="hover:bg-secondary flex w-full items-center gap-3 rounded-xl p-2 text-left"
                >
                  <Poster media={entry.media} fallbackTitle={false} className="w-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <TitlePair media={entry.media} size="sm" truncate />
                    <span className="text-muted-foreground block text-xs">
                      {[entry.media.releaseYear, kindLabel(entry.media)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
