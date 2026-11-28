import { Globe, Heart, LoaderCircle, Lock, Trash2, UsersRound, type LucideIcon } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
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
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePreferences } from '@/features/preferences/usePreferences'
import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import {
  LIBRARY_STATUSES,
  type LibraryStatus,
  type MediaKind,
  type Visibility,
} from '@/types/media'
import {
  formFromRow,
  rowFromForm,
  today,
  validateEntry,
  withStatus,
  type EntryErrors,
  type EntryForm,
  type EntryRow,
} from './entry'
import { useRemoveEntry, useSaveEntry, type EntryTarget } from './queries'

export interface EntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  media: { title: string; kind: MediaKind }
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
export function EntryDialog({ open, onOpenChange, media, target, entry }: EntryDialogProps) {
  const [preferences] = usePreferences()
  const [form, setForm] = useState<EntryForm>(() =>
    formFromRow(entry, preferences.defaultEntryVisibility),
  )
  const [errors, setErrors] = useState<EntryErrors>({})
  const [confirmRemove, setConfirmRemove] = useState(false)
  const save = useSaveEntry()
  const remove = useRemoveEntry()
  const id = useId()
  const field = (name: keyof EntryForm) => `${id}-${name}`
  const isNew = !entry

  const set = <K extends keyof EntryForm>(key: K, value: EntryForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateEntry(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    try {
      await save.mutateAsync({
        target,
        entryId: entry?.id ?? null,
        values: rowFromForm(form, { ratingsEnabled: preferences.ratingsEnabled, kind: media.kind }),
      })
      toast.success(isNew ? 'Added to your library' : 'Saved', {
        description: `${media.title} · ${statusMeta[form.status].label}`,
      })
      onOpenChange(false)
    } catch (error) {
      toast.error('Couldn’t save', {
        description: error instanceof Error ? error.message : String(error),
      })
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
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const visibility = VISIBILITY.find((v) => v.value === form.visibility) ?? VISIBILITY[0]
  const max = today()

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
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
                onValueChange={(value) =>
                  value && setForm((f) => withStatus(f, value as LibraryStatus))
                }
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

            <div className="grid gap-4 min-[420px]:grid-cols-2">
              <Field id={field('startedAt')} label="Started" error={errors.startedAt}>
                <Input
                  id={field('startedAt')}
                  type="date"
                  max={max}
                  value={form.startedAt}
                  onChange={(e) => set('startedAt', e.target.value)}
                  {...errorProps(field('startedAt'), errors.startedAt)}
                />
              </Field>
              <Field id={field('completedAt')} label="Finished" error={errors.completedAt}>
                <Input
                  id={field('completedAt')}
                  type="date"
                  min={form.startedAt || undefined}
                  max={max}
                  value={form.completedAt}
                  onChange={(e) => set('completedAt', e.target.value)}
                  {...errorProps(field('completedAt'), errors.completedAt)}
                />
              </Field>
            </div>

            {media.kind === 'series' && (
              <div className="grid grid-cols-2 gap-4">
                <Field
                  id={field('currentSeason')}
                  label="Current season"
                  error={errors.currentSeason}
                >
                  <Input
                    id={field('currentSeason')}
                    inputMode="numeric"
                    placeholder="e.g. 1"
                    value={form.currentSeason}
                    onChange={(e) => set('currentSeason', e.target.value)}
                    {...errorProps(field('currentSeason'), errors.currentSeason)}
                  />
                </Field>
                <Field
                  id={field('currentEpisode')}
                  label="Current episode"
                  error={errors.currentEpisode}
                >
                  <Input
                    id={field('currentEpisode')}
                    inputMode="numeric"
                    placeholder="e.g. 4"
                    value={form.currentEpisode}
                    onChange={(e) => set('currentEpisode', e.target.value)}
                    {...errorProps(field('currentEpisode'), errors.currentEpisode)}
                  />
                </Field>
              </div>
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
                maxLength={5000}
                value={form.review}
                onChange={(e) => set('review', e.target.value)}
                className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
                {...errorProps(field('review'), errors.review)}
              />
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

          <DialogFooter className="gap-2 sm:justify-between">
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
              <span className="hidden sm:block" />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" form={field('status')} disabled={save.isPending}>
                {save.isPending && (
                  <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
                )}
                {isNew ? 'Add to library' : 'Save'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${media.title}?`}
        description="This deletes its status, dates, rating, notes and any watch history for it. It can’t be undone."
        confirmLabel={remove.isPending ? 'Removing' : 'Remove from library'}
        onConfirm={() => void confirmRemoval()}
      />
    </>
  )
}
