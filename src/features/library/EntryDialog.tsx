import { problem } from '@/lib/problem'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe, Heart, Lock, Trash2, UsersRound, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/responsive-dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { loadCatalogEpisodes } from '@/features/catalog/api'
import { usePreferences } from '@/features/preferences/usePreferences'
import { countEpisodesWatched, useEpisodeProgress } from '@/features/watch/queries'
import {
  availableEpisodes,
  episodesSoFar,
  regularSeasons,
  SoFarError,
  type EpisodeSource,
  type LoadEpisodes,
  type SoFar,
} from '@/features/watch/soFar'
import { SoFarField, type SoFarForm } from '@/features/watch/SoFarField'
import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import {
  LIBRARY_STATUSES,
  type LibraryStatus,
  type MediaKind,
  type Visibility,
} from '@/types/media'
import {
  changedValues,
  formFromRow,
  REVIEW_LIMIT,
  rowFromForm,
  today,
  validateEntry,
  type EntryErrors,
  type EntryForm,
  type EntryRow,
} from './entry'
import { useRemoveEntry, useSaveEntry, type EntryTarget } from './queries'
import { Spines } from '@/components/feedback/ShelfLoader'

export interface EntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  media: { title: string; kind: MediaKind }
  /** A series' episodes, so the dialog can ask how far the user has watched. */
  source?: EpisodeSource
  /** What to save when there's no entry yet. */
  target: EntryTarget
  entry: EntryRow | null
}

const VISIBILITY: { value: Visibility; label: string; icon: LucideIcon; hint: string }[] = [
  { value: 'private', label: 'Private', icon: Lock, hint: 'Only you can see this entry.' },
  {
    value: 'followers',
    label: 'Followers',
    icon: UsersRound,
    hint: 'You and the followers you’ve accepted.',
  },
  {
    value: 'public',
    label: 'Public',
    icon: Globe,
    hint: 'Anyone who can see your profile.',
  },
]

function Field({
  id,
  label,
  error,
  children,
  className,
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  )
}

const errorProps = (id: string, error?: string) =>
  error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}

/** Add a title to the library, or edit its entry. Remount (via `key`) for each opening. */
export function EntryDialog({
  open,
  onOpenChange,
  media,
  source,
  target,
  entry,
}: EntryDialogProps) {
  const [preferences] = usePreferences()
  // As the entry was when the dialog opened; it can change underneath.
  const [initial] = useState(() => ({
    row: entry,
    form: formFromRow(entry, preferences.defaultEntryVisibility),
  }))
  const [form, setForm] = useState<EntryForm>(initial.form)
  const [errors, setErrors] = useState<EntryErrors>({})
  const [confirmRemove, setConfirmRemove] = useState(false)
  const queryClient = useQueryClient()
  const save = useSaveEntry()
  const remove = useRemoveEntry()
  const progress = useEpisodeProgress(source && entry ? entry.id : null)
  const [chosen, setChosen] = useState<SoFarForm | null>(null)
  const [soFarError, setSoFarError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const id = useId()
  const field = (name: keyof EntryForm) => `${id}-${name}`
  const isNew = !entry

  const asksHowFar = !!source && form.status !== 'planned'
  const watched = [...(progress.data?.keys() ?? [])].filter((k) => !k.startsWith('0:')).length
  // Completed means all of it unless told otherwise; an entry with marks is left alone.
  const soFar: SoFarForm = chosen ?? {
    type:
      form.status === 'completed' && (isNew || (progress.isSuccess && watched === 0))
        ? 'all'
        : isNew
          ? 'upTo'
          : 'keep',
    season: entry?.current_season_number || (source ? (regularSeasons(source)[0]?.number ?? 1) : 1),
    episode: entry?.current_episode_number ? String(entry.current_episode_number) : '',
  }

  const loadPage: LoadEpisodes = (ref, season, page) =>
    queryClient.fetchQuery({
      queryKey: ['catalog', 'episodes-page', ref, season, page],
      queryFn: ({ signal }) => loadCatalogEpisodes({ ...ref, season, page }, signal),
      staleTime: 30 * 60_000,
      networkMode: 'always',
    })
  const choices = useQuery({
    queryKey: ['catalog', 'episode-choices', source, soFar.season],
    queryFn: () => (source ? availableEpisodes(source, soFar.season, loadPage, today()) : null),
    enabled: open && asksHowFar && soFar.type === 'upTo',
    staleTime: 30 * 60_000,
    // Typing the number is the way out, so don't keep anyone waiting for it.
    retry: false,
  })

  const unsaved = open && !busy && form.review.trim() !== initial.form.review.trim()
  const blocker = useBlocker(unsaved)
  const leaving = useRef(false)
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  /** Closing by a click outside, Escape or the corner button: easy to do by accident. */
  function requestOpen(next: boolean) {
    if (!next && unsaved) setConfirmDiscard(true)
    else onOpenChange(next)
  }

  const set = <K extends keyof EntryForm>(key: K, value: EntryForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateEntry(form)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      if (found.review) document.getElementById(field('review'))?.focus()
      return
    }
    setSoFarError(null)

    let answer: SoFar = { type: 'keep' }
    if (asksHowFar) {
      if (soFar.type !== 'upTo') answer = { type: soFar.type }
      else if (/^[1-9]\d{0,5}$/.test(soFar.episode.trim()))
        answer = { type: 'upTo', season: soFar.season, episode: Number(soFar.episode) }
      else {
        setSoFarError(
          soFar.episode.trim()
            ? 'Type the episode’s number, like 12.'
            : 'Which episode did you last watch?',
        )
        return
      }
    }

    // As many as are saved in one go.
    if (answer.type === 'upTo' && answer.episode > 5000) {
      setSoFarError('Up to 5,000 episodes can be marked.')
      return
    }

    setBusy(true)
    try {
      // Worked out before anything is saved, so a bad answer changes nothing.
      const episodes =
        source && answer.type !== 'keep'
          ? await episodesSoFar(source, answer, loadPage, today())
          : null
      const options = { ratingsEnabled: preferences.ratingsEnabled, row: initial.row }
      const values = rowFromForm(form, options)
      const saved = await save.mutateAsync({
        target,
        entryId: entry?.id ?? null,
        values: entry ? changedValues(rowFromForm(initial.form, options), values) : values,
        episodes: episodes ?? undefined,
      })
      // Going back never removes an episode someone ticked themselves, so say when some stay.
      const kept =
        episodes && !isNew && (answer.type === 'none' || answer.type === 'upTo')
          ? (await countEpisodesWatched(saved.entryId).catch(() => 0)) - episodes.length
          : 0
      if (kept > 0)
        toast.info(
          kept === 1
            ? 'Saved, but 1 episode you ticked yourself stays watched'
            : `Saved, but ${kept} episodes you ticked yourself stay watched`,
          {
            description: source?.ref ? 'You can untick them under Episodes.' : undefined,
            duration: 10_000,
          },
        )
      else
        toast.success(isNew ? 'Added to your library' : 'Saved', {
          description: `${media.title} · ${statusMeta[form.status].label}`,
        })
      onOpenChange(false)
    } catch (error) {
      if (error instanceof SoFarError) setSoFarError(error.message)
      else
        toast.error('Couldn’t save', {
          description: problem(error),
        })
    } finally {
      setBusy(false)
    }
  }

  async function confirmRemoval() {
    if (!entry) return
    try {
      await remove.mutateAsync(entry.id)
      toast.success('Removed from your library', { description: media.title })
      setConfirmRemove(false)
      onOpenChange(false)
    } catch (error) {
      toast.error('Couldn’t remove it', {
        description: problem(error),
      })
    }
  }

  const visibility = VISIBILITY.find((v) => v.value === form.visibility) ?? VISIBILITY[0]

  return (
    <>
      <Dialog open={open} onOpenChange={requestOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{isNew ? 'Add to library' : 'Edit entry'}</DialogTitle>
            <DialogDescription>{media.title}</DialogDescription>
          </DialogHeader>

          <form id={field('status')} onSubmit={submit} noValidate className="grid gap-6">
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Status</legend>
              <ToggleGroup
                type="single"
                aria-label="Status"
                value={form.status}
                onValueChange={(value) => value && set('status', value as LibraryStatus)}
                className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5"
              >
                {LIBRARY_STATUSES.map((status) => {
                  const { label, icon: Icon, tone } = statusMeta[status]
                  return (
                    <ToggleGroupItem
                      key={status}
                      value={status}
                      className={cn(
                        'h-11 w-full justify-start gap-2 rounded-xl border px-3 text-sm sm:justify-center',
                        'data-[state=on]:border-primary data-[state=on]:bg-primary/10',
                      )}
                    >
                      <Icon aria-hidden className={cn('size-4', tone)} />
                      {label}
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            </fieldset>

            {asksHowFar && source && (
              <SoFarField
                source={source}
                value={soFar}
                episodes={choices.data}
                episodesFailed={choices.isError}
                onChange={(value) => {
                  setChosen(value)
                  setSoFarError(null)
                }}
                watched={watched}
                isNew={isNew}
                error={soFarError}
              />
            )}

            {preferences.ratingsEnabled && (
              <fieldset className="grid gap-2">
                <div className="flex items-baseline justify-between">
                  <legend className="text-sm font-medium">
                    Rating <span className="text-muted-foreground font-normal">(optional)</span>
                  </legend>
                  {form.rating != null && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0"
                      onClick={() => set('rating', null)}
                    >
                      Clear rating
                    </Button>
                  )}
                </div>
                <ToggleGroup
                  type="single"
                  aria-label="Rating out of 10"
                  value={form.rating == null ? '' : String(form.rating)}
                  onValueChange={(value) => set('rating', value ? Number(value) : null)}
                  className="grid w-full grid-cols-5 gap-2 sm:grid-cols-10"
                >
                  {Array.from({ length: 10 }, (_, i) => String(i + 1)).map((value) => (
                    <ToggleGroupItem
                      key={value}
                      value={value}
                      aria-label={`${value} out of 10`}
                      className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-11 w-full rounded-xl border text-sm tabular-nums data-[state=on]:border-transparent"
                    >
                      {value}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {errors.rating && <p className="text-destructive text-xs">{errors.rating}</p>}
              </fieldset>
            )}

            <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
              <Label htmlFor={field('isFavorite')} className="gap-2 font-normal">
                <Heart
                  aria-hidden
                  className={cn('size-4', form.isFavorite && 'text-favorite fill-current')}
                />
                Favourite
              </Label>
              <Switch
                id={field('isFavorite')}
                checked={form.isFavorite}
                onCheckedChange={(checked) => set('isFavorite', checked)}
              />
            </div>

            <Field id={field('review')} label="Notes or review (optional)" error={errors.review}>
              <textarea
                id={field('review')}
                rows={3}
                value={form.review}
                onChange={(e) => set('review', e.target.value)}
                className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
                {...errorProps(field('review'), errors.review)}
              />
              {form.review.length > REVIEW_LIMIT - 500 && (
                <p
                  className={cn(
                    'text-muted-foreground text-xs tabular-nums',
                    form.review.trim().length > REVIEW_LIMIT && 'text-destructive',
                  )}
                >
                  {form.review.trim().length.toLocaleString('en')} / 5,000
                </p>
              )}
            </Field>
            {form.review.trim() && (
              <div className="-mt-3 flex items-center justify-between gap-4">
                <Label
                  htmlFor={field('reviewHasSpoilers')}
                  className="text-muted-foreground font-normal"
                >
                  Contains spoilers (hidden until someone chooses to reveal)
                </Label>
                <Switch
                  id={field('reviewHasSpoilers')}
                  checked={form.reviewHasSpoilers}
                  onCheckedChange={(checked) => set('reviewHasSpoilers', checked)}
                />
              </div>
            )}

            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Who can see this entry</legend>
              <ToggleGroup
                type="single"
                aria-label="Who can see this entry"
                value={form.visibility}
                onValueChange={(value) => value && set('visibility', value as Visibility)}
                className="grid w-full grid-cols-3 gap-2"
              >
                {VISIBILITY.map(({ value, label, icon: Icon }) => (
                  <ToggleGroupItem
                    key={value}
                    value={value}
                    className="data-[state=on]:border-primary data-[state=on]:bg-primary/10 h-11 w-full gap-2 rounded-xl border px-2 text-sm"
                  >
                    <Icon aria-hidden className="size-4" />
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <p className="text-muted-foreground text-xs">{visibility?.hint}</p>
            </fieldset>
          </form>

          <DialogFooter className="flex-row items-center justify-between gap-2">
            {entry ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive sm:mr-auto"
                onClick={() => setConfirmRemove(true)}
              >
                <Trash2 data-icon="inline-start" aria-hidden />
                Remove
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {/* On a phone the close button in the corner does this, leaving room for Save. */}
              <Button
                type="button"
                variant="ghost"
                className="max-sm:hidden"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form={field('status')}
                disabled={busy || (!!entry && !!source && progress.isPending)}
              >
                {busy && <Spines />}
                {isNew ? 'Add to library' : 'Save'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDiscard || blocker.state === 'blocked'}
        onOpenChange={(next) => {
          if (next) return
          setConfirmDiscard(false)
          if (blocker.state === 'blocked' && !leaving.current) blocker.reset()
        }}
        title="Discard your notes?"
        description="What you wrote hasn’t been saved."
        confirmLabel="Discard"
        onConfirm={() => {
          if (blocker.state === 'blocked') {
            leaving.current = true
            blocker.proceed()
          } else onOpenChange(false)
        }}
      />
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${media.title}?`}
        description="This deletes its status, rating, notes and watched episodes. It can’t be undone."
        confirmLabel={remove.isPending ? 'Removing' : 'Remove from library'}
        onConfirm={() => void confirmRemoval()}
      />
    </>
  )
}
