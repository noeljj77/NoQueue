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
import { NativeSelect } from '@/components/ui/native-select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { ProfileCollection } from '@/features/social/audience'
import type { Visibility } from '@/types/media'
import { VISIBILITY_META } from './visibility'
import { useSaveCollection } from './queries'

const EMOJI = ['🎞️', '🍿', '📼', '🌙', '☕', '🔥', '💔', '🌸', '🎃', '🎄', '🏝️', '⭐']

/** Create or edit a collection. Remount per opening. */
export function CollectionDialog({
  open,
  onOpenChange,
  collection,
  defaultVisibility = 'private',
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  collection?: ProfileCollection
  defaultVisibility?: Visibility
  onSaved?: (id: string, name: string) => void
}) {
  const [name, setName] = useState(collection?.name ?? '')
  const [description, setDescription] = useState(collection?.description ?? '')
  const [emoji, setEmoji] = useState(collection?.emoji ?? '')
  const [visibility, setVisibility] = useState<Visibility>(
    collection?.visibility ?? defaultVisibility,
  )
  const [cover, setCover] = useState(collection?.coverMediaItemId ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveCollection()
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Give it a name.')
    setError(null)
    save.mutate(
      {
        id: collection?.id ?? null,
        fields: {
          name: trimmed,
          description: description.trim() || null,
          emoji: emoji || null,
          visibility,
          ...(collection && { cover_media_item_id: cover || null }),
        },
      },
      {
        onSuccess: (savedId) => {
          toast.success(collection ? 'Collection saved' : `Created “${trimmed}”`)
          onOpenChange(false)
          onSaved?.(savedId, trimmed)
        },
        onError: (e) => setError(e.message),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{collection ? 'Edit collection' : 'New collection'}</DialogTitle>
          <DialogDescription>
            Group titles your way. A title can sit in as many collections as you like.
          </DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} onSubmit={submit} noValidate className="grid gap-5">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={80}
              autoFocus
              placeholder="Comfort anime, Malayalam classics…"
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!error}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-description`}>Description (optional)</Label>
            <textarea
              id={`${id}-description`}
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
            />
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Icon (optional)</legend>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setEmoji('')}
                aria-pressed={emoji === ''}
                className="aria-pressed:border-primary aria-pressed:bg-primary/10 h-9 rounded-lg border px-2.5 text-xs"
              >
                None
              </button>
              {EMOJI.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  aria-pressed={emoji === e}
                  aria-label={`Icon ${e}`}
                  className="aria-pressed:border-primary aria-pressed:bg-primary/10 grid size-9 place-items-center rounded-lg border text-lg"
                >
                  {e}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-2">
            <p className="text-sm font-medium" id={`${id}-vis`}>
              Who can see it
            </p>
            <ToggleGroup
              type="single"
              aria-labelledby={`${id}-vis`}
              value={visibility}
              onValueChange={(v) => v && setVisibility(v as Visibility)}
              className="bg-secondary w-full rounded-xl p-1"
            >
              {(Object.keys(VISIBILITY_META) as Visibility[]).map((v) => {
                const meta = VISIBILITY_META[v]
                return (
                  <ToggleGroupItem
                    key={v}
                    value={v}
                    className="data-[state=on]:bg-background data-[state=on]:text-foreground h-9 flex-1 gap-1.5 rounded-lg text-sm data-[state=on]:shadow-sm"
                  >
                    <meta.icon aria-hidden className="size-4" />
                    {meta.label}
                  </ToggleGroupItem>
                )
              })}
            </ToggleGroup>
            <p className="text-muted-foreground text-xs">
              Titles whose library entries are more private than the collection stay hidden from
              others.
            </p>
          </div>
          {collection && collection.items.length > 0 && (
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-cover`}>Cover</Label>
              <NativeSelect
                id={`${id}-cover`}
                value={cover}
                onChange={(e) => setCover(e.target.value)}
              >
                <option value="">Collage of the first four</option>
                {collection.items.map((item) => (
                  <option key={item.mediaItemId} value={item.mediaItemId}>
                    {item.media.title}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={save.isPending}>
            {save.isPending && (
              <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
            )}
            {collection ? 'Save' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
