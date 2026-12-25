import { cleanName } from '@/lib/names'
import { problem } from '@/lib/problem'
import type { ManualItem } from '@catalog/contract'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/responsive-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { usePreferences } from '@/features/preferences/usePreferences'
import { useSaveEntry } from '@/features/library/queries'
import { COMMON_LANGUAGES } from './searchFilters'
import { Spines } from '@/components/feedback/ShelfLoader'

interface ManualAddDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTitle?: string
}

const optionalInt = (value: FormDataEntryValue | null) => {
  const text = String(value ?? '').trim()
  return text ? Number(text) : undefined
}

/** For titles no catalogue has. Saved as a hand-entered title and put on the watchlist. */
export function ManualAddDialog({ open, onOpenChange, initialTitle }: ManualAddDialogProps) {
  const add = useSaveEntry()
  const [preferences] = usePreferences()
  const navigate = useNavigate()
  const [kind, setKind] = useState<ManualItem['kind']>('movie')
  const [anime, setAnime] = useState(false)
  const [untitled, setUntitled] = useState(false)
  const id = useId()
  const field = (name: string) => `${id}-${name}`

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim() || undefined
    const title = cleanName(text('title') ?? '')
    if (!title) {
      setUntitled(true)
      document.getElementById(field('title'))?.focus()
      return
    }
    const item: ManualItem = {
      kind,
      category: anime ? 'anime' : 'general',
      title,
      originalTitle: cleanName(text('originalTitle') ?? '') || undefined,
      releaseYear: optionalInt(form.get('releaseYear')),
      originalLanguage: text('originalLanguage'),
      overview: text('overview'),
      ...(kind === 'series'
        ? { episodeCount: optionalInt(form.get('episodeCount')) }
        : { runtimeMinutes: optionalInt(form.get('runtimeMinutes')) }),
    }
    try {
      const { mediaItemId } = await add.mutateAsync({
        target: { type: 'manual', item },
        entryId: null,
        values: { status: 'planned', visibility: preferences.defaultEntryVisibility },
      })
      toast.success('Added to your library', { description: `${item.title} · Watchlist` })
      onOpenChange(false)
      navigate(`/title/${mediaItemId}`)
    } catch (error) {
      toast.error('Couldn’t add that title', {
        description: problem(error),
      })
    }
  }

  const thisYear = new Date().getFullYear()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a title by hand</DialogTitle>
          <DialogDescription>
            For films and series no catalogue lists yet. It goes on your watchlist.
          </DialogDescription>
        </DialogHeader>
        <form id={field('form')} onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={field('title')}>Title</Label>
            <Input
              id={field('title')}
              name="title"
              required
              maxLength={300}
              defaultValue={initialTitle}
              onChange={() => setUntitled(false)}
              aria-invalid={untitled || undefined}
              aria-describedby={untitled ? field('untitled') : undefined}
            />
            {untitled && (
              <p id={field('untitled')} role="alert" className="text-destructive text-xs">
                Give it a title.
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={field('originalTitle')}>Original title (optional)</Label>
            <Input
              id={field('originalTitle')}
              name="originalTitle"
              maxLength={300}
              placeholder="In its own script, e.g. പ്രേമം"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor={field('kind')}>Type</Label>
              <NativeSelect
                id={field('kind')}
                value={kind}
                onChange={(e) => setKind(e.target.value as ManualItem['kind'])}
              >
                <option value="movie">Film</option>
                <option value="series">Series</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={field('releaseYear')}>Year (optional)</Label>
              <Input
                id={field('releaseYear')}
                name="releaseYear"
                type="number"
                inputMode="numeric"
                min={1870}
                max={thisYear + 5}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={field('originalLanguage')}>Language (optional)</Label>
              <NativeSelect id={field('originalLanguage')} name="originalLanguage" defaultValue="">
                <option value="">Not set</option>
                {COMMON_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {kind === 'series' ? (
              <div className="grid gap-1.5">
                <Label htmlFor={field('episodeCount')}>Episodes (optional)</Label>
                <Input
                  id={field('episodeCount')}
                  name="episodeCount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={10000}
                />
              </div>
            ) : (
              <div className="grid gap-1.5">
                <Label htmlFor={field('runtimeMinutes')}>Minutes (optional)</Label>
                <Input
                  id={field('runtimeMinutes')}
                  name="runtimeMinutes"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000}
                />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
            <Label htmlFor={field('anime')} className="font-normal">
              This is anime
            </Label>
            <Switch id={field('anime')} checked={anime} onCheckedChange={setAnime} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={field('overview')}>Short description (optional)</Label>
            <textarea
              id={field('overview')}
              name="overview"
              maxLength={2000}
              rows={3}
              className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
            />
          </div>
        </form>
        <DialogFooter className="flex-row justify-end">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={field('form')} disabled={add.isPending}>
            {add.isPending && <Spines />}
            Add to library
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
