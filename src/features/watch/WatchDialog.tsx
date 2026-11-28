import { LoaderCircle } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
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
import { toLocalInput } from '@/lib/format'
import { useLogFilmWatch, useUpdateWatch } from './queries'

export type WatchDialogMode =
  | { type: 'log-film'; entryId: string; onLogged: () => void }
  | { type: 'edit'; id: string; watchedAt: string; note: string | null; label: string }

interface WatchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  mode: WatchDialogMode
}

/** Log a film viewing, or edit any viewing's date, time and note. Remount per opening. */
export function WatchDialog({ open, onOpenChange, title, mode }: WatchDialogProps) {
  const [when, setWhen] = useState(() =>
    toLocalInput(mode.type === 'edit' ? mode.watchedAt : new Date()),
  )
  const [note, setNote] = useState(mode.type === 'edit' ? (mode.note ?? '') : '')
  const [error, setError] = useState<string | null>(null)
  const logFilm = useLogFilmWatch()
  const update = useUpdateWatch()
  const pending = logFilm.isPending || update.isPending
  const id = useId()
  const max = toLocalInput(new Date())

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const date = new Date(when)
    if (!when || Number.isNaN(date.getTime())) return setError('Pick a date and time.')
    if (date.getTime() > Date.now() + 60_000) return setError('Can’t be in the future.')
    setError(null)
    const watchedAt = date.toISOString()
    const trimmed = note.trim() || null
    try {
      if (mode.type === 'log-film') {
        await logFilm.mutateAsync({ entryId: mode.entryId, watchedAt, note: trimmed })
        mode.onLogged()
      } else {
        await update.mutateAsync({ id: mode.id, watchedAt, note: trimmed })
        toast.success('Watch updated')
      }
      onOpenChange(false)
    } catch (e) {
      toast.error('Couldn’t save that watch', {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode.type === 'edit' ? 'Edit watch' : 'Log a watch'}</DialogTitle>
          <DialogDescription>
            {mode.type === 'edit' ? `${title} · ${mode.label}` : title}
          </DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} onSubmit={submit} noValidate className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-when`}>Watched on</Label>
            <Input
              id={`${id}-when`}
              type="datetime-local"
              max={max}
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <p id={`${id}-error`} className="text-destructive text-xs">
                {error}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-note`}>Note (optional)</Label>
            <textarea
              id={`${id}-note`}
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Where, with whom, what stood out"
              className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
            />
          </div>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={pending}>
            {pending && (
              <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
            )}
            {mode.type === 'edit' ? 'Save' : 'Log watch'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
