import { cleanName } from '@/lib/names'
import { problem } from '@/lib/problem'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import type { ProfileRow } from '@/features/account/queries'
import type { LibraryEntry } from '@/features/library/queries'
import { cn } from '@/lib/utils'
import { AddTitlesDialog } from './AddTitlesDialog'
import { posterColor, SWATCHES } from './color'
import { rememberShelves, saveShelves } from './queries'
import { Saver, type SaveStatus } from './saver'
import { ShareDialog } from './ShareDialog'
import {
  addShelf,
  addSpines,
  arrange,
  editSpine,
  find,
  MAX_HEIGHT,
  MAX_NAME,
  MAX_SHELVES,
  MAX_SPINES,
  MIN_HEIGHT,
  moveSpine,
  nudge,
  removeShelf,
  removeSpine,
  renameShelf,
  type Lettering,
  type Order,
  type ShelfOf,
  type Spine,
} from './showcase'
import { SpineLettering, SpinePoster } from './SpineLettering'
import { spineStyle } from './spineStyle'
import { useDragSpine } from './useDragSpine'
import './showcase.css'

const SAVE_AFTER_MS = 700
const LETTERING: Record<Lettering, string> = {
  both: 'Both titles',
  title: 'Title',
  original: 'Original title',
}

/** Arranging a showcase: drag, style, name, order, undo. Saves by itself. */
export function ShowcaseEditor({
  profile,
  entries,
  initial,
  unsaved,
}: {
  profile: ProfileRow
  /** Finished titles, for adding. */
  entries: LibraryEntry[]
  initial: ShelfOf[]
  /** The first arrangement was made here and isn't stored yet. */
  unsaved: boolean
}) {
  const queryClient = useQueryClient()
  const [shelves, setShelves] = useState(initial)
  const [past, setPast] = useState<ShelfOf[][]>([])
  const [chosen, setChosen] = useState<string | null>(null)
  const [adding, setAdding] = useState<number | null>(null)
  const [sharing, setSharing] = useState(false)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [said, setSaid] = useState('')

  /* ── Saving ── */
  const current = useRef(shelves)
  const [saver] = useState(
    () =>
      new Saver<ShelfOf[]>(
        async (next) => {
          await saveShelves(next)
          rememberShelves(queryClient, profile.username, profile.display_name, profile.id, next)
        },
        (now, error) => {
          setStatus(now)
          if (now === 'failed')
            toast.error('Couldn’t save your showcase', {
              id: 'showcase-save',
              description: problem(error),
            })
        },
        SAVE_AFTER_MS,
      ),
  )

  const changed = useCallback(
    (next: ShelfOf[]) => {
      current.current = next
      saver.change(next)
    },
    [saver],
  )

  useEffect(() => {
    if (unsaved) changed(initial)
    const leaving = () => {
      if (document.visibilityState === 'hidden') void saver.flush()
    }
    // Reloading or closing before a change is stored: save it now, and ask to wait for it.
    const unloading = (event: BeforeUnloadEvent) => {
      if (saver.settled) return
      event.preventDefault()
      void saver.flush()
    }
    document.addEventListener('visibilitychange', leaving)
    window.addEventListener('beforeunload', unloading)
    return () => {
      document.removeEventListener('visibilitychange', leaving)
      window.removeEventListener('beforeunload', unloading)
      void saver.flush()
    }
  }, [saver, changed, initial, unsaved])

  // Colours arrive after the first arrangement: read from the posters, one by one.
  useEffect(() => {
    if (!unsaved) return
    let active = true
    void Promise.all(
      initial
        .flatMap((s) => s.spines)
        .map(async (s) => [s.entry, await posterColor(s.posterUrl, s.entry)] as const),
    ).then((colors) => {
      if (!active) return
      const next = colors.reduce((all, [entry, color]) => {
        const at = find(all, entry)
        return at ? editSpine(all, entry, { color }) : all
      }, current.current)
      setShelves(next)
      changed(next)
    })
    return () => {
      active = false
    }
  }, [unsaved, initial, changed])

  function change(next: ShelfOf[], announce?: string) {
    if (next === shelves) return
    setPast((all) => [...all.slice(-49), shelves])
    setShelves(next)
    changed(next)
    if (announce) setSaid(announce)
  }

  function undo() {
    const previous = past.at(-1)
    if (!previous) return
    setPast((all) => all.slice(0, -1))
    setShelves(previous)
    changed(previous)
    setSaid('Undone')
    if (chosen && !find(previous, chosen)) setChosen(null)
  }

  /* ── Moving ── */
  const beforeDrag = useRef<ShelfOf[] | null>(null)
  const {
    container,
    lifted: dragged,
    onPointerDown,
    wasDrag,
  } = useDragSpine({
    onLift: () => {
      beforeDrag.current = current.current
    },
    onOver: (entry, shelf, index) => {
      const next = moveSpine(current.current, entry, shelf, index)
      if (next === current.current) return
      current.current = next
      setShelves(next)
    },
    onDrop: () => {
      const before = beforeDrag.current
      beforeDrag.current = null
      if (!before || before === current.current) return
      setPast((all) => [...all.slice(-49), before])
      changed(current.current)
    },
  })

  const where = (all: ShelfOf[], entry: string) => {
    const at = find(all, entry)
    return at
      ? `${at.spine.title}: ${at.index + 1} of ${all[at.shelf]?.spines.length} on ${all[at.shelf]?.name}`
      : ''
  }

  function step(entry: string, by: -1 | 1) {
    const next = nudge(shelves, entry, by)
    if (next !== shelves) change(next, where(next, entry))
  }

  function toShelf(entry: string, shelf: number) {
    const next = moveSpine(shelves, entry, shelf, MAX_SPINES)
    if (next === shelves)
      toast.info('That shelf is full', { description: `It holds ${MAX_SPINES}.` })
    else change(next, where(next, entry))
  }

  function focusSpine(entry: string) {
    container.current
      ?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entry)}"] .case-spine`)
      ?.focus()
  }

  // Arrows look along a shelf; with Shift they carry the spine.
  function onKeyDown(event: KeyboardEvent<HTMLElement>, entry: string) {
    const at = find(shelves, entry)
    if (!at) return
    const side = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const rise = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (side === 0 && rise === 0) return
    event.preventDefault()
    if (event.shiftKey) {
      if (side !== 0) step(entry, side as -1 | 1)
      else if (shelves[at.shelf + rise]) toShelf(entry, at.shelf + rise)
      requestAnimationFrame(() => focusSpine(entry))
      return
    }
    const row = shelves[at.shelf + rise]?.spines ?? []
    const target = rise === 0 ? row[at.index + side] : row[Math.min(at.index, row.length - 1)]
    if (target) {
      setChosen(target.entry)
      focusSpine(target.entry)
    }
  }

  async function add(shelf: number, picked: Spine[]) {
    const colored = await Promise.all(
      picked.map(async (s) => ({ ...s, color: await posterColor(s.posterUrl, s.entry) })),
    )
    const next = addSpines(current.current, shelf, colored)
    setPast((all) => [...all.slice(-49), current.current])
    setShelves(next)
    changed(next)
  }

  const at = chosen ? find(shelves, chosen) : null
  const lifted = dragged ? find(shelves, dragged.entry) : null
  const total = shelves.reduce((n, s) => n + s.spines.length, 0)

  return (
    <div className={cn('space-y-8', at && 'pb-48 sm:pb-32')}>
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Your showcase</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            What you’ve finished, on shelves of your own to show people.{' '}
            <span role="status" className="inline-block">
              {status === 'saving' ? 'Saving…' : status === 'failed' ? 'Not saved. ' : 'Saved.'}
              {status === 'failed' && (
                <button
                  type="button"
                  className="text-foreground underline underline-offset-4"
                  onClick={() => saver.retry()}
                >
                  Try again
                </button>
              )}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label="Arrange"
            className="w-40"
            value=""
            onChange={(e) => {
              change(arrange(shelves, e.target.value as Order), 'Rearranged')
            }}
          >
            <option value="" disabled>
              Arrange…
            </option>
            <option value="colour">By colour</option>
            <option value="language">By language</option>
            <option value="title">A to Z</option>
          </NativeSelect>
          <Button variant="outline" size="lg" onClick={undo} disabled={past.length === 0}>
            <RotateCcw data-icon="inline-start" aria-hidden />
            Undo
          </Button>
          <Button
            size="lg"
            disabled={total === 0}
            onClick={() => {
              void saver.flush().then(() => setSharing(true))
            }}
          >
            <Share2 data-icon="inline-start" aria-hidden />
            Share
          </Button>
        </div>
      </header>

      <p className="sr-only" id="showcase-help">
        Arrow keys move along the shelves. Hold Shift to carry the title.
      </p>
      <div ref={container} className="case-editing space-y-8" onPointerDown={onPointerDown}>
        {shelves.map((shelf, i) => (
          <section key={i} aria-label={shelf.name}>
            <div className="mb-3 flex items-center gap-2">
              <input
                aria-label={`Name of shelf ${i + 1}`}
                value={shelf.name}
                maxLength={MAX_NAME}
                onChange={(e) => change(renameShelf(shelves, i, e.target.value))}
                onBlur={(e) => {
                  if (!cleanName(e.target.value)) change(renameShelf(shelves, i, `Shelf ${i + 1}`))
                }}
                className="font-display hover:border-input focus:border-input min-w-0 flex-1 rounded-lg border border-transparent bg-transparent py-1 text-xl outline-none sm:text-2xl"
              />
              <Button
                variant="ghost"
                onClick={() => setAdding(i)}
                disabled={shelf.spines.length >= MAX_SPINES}
              >
                <Plus data-icon="inline-start" aria-hidden />
                Add titles<span className="sr-only"> to {shelf.name}</span>
              </Button>
              {shelves.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove the shelf ${shelf.name}`}
                  onClick={() => {
                    if (at?.shelf === i) setChosen(null)
                    change(removeShelf(shelves, i), `${shelf.name} removed`)
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </div>
            <ul role="list" data-row={i} className="case-row" aria-describedby="showcase-help">
              {shelf.spines.map((spine, n) => {
                // One stop for Tab on each shelf: the chosen spine, or the first.
                const stop = at?.shelf === i ? spine.entry === chosen : n === 0
                return (
                  <li
                    key={spine.entry}
                    data-entry={spine.entry}
                    data-out={spine.faceOut || undefined}
                    data-chosen={spine.entry === chosen || undefined}
                    data-lifted={spine.entry === dragged?.entry || undefined}
                    className="case-item"
                    style={spineStyle(spine)}
                  >
                    {spine.faceOut && (
                      <div className="case-face">
                        <SpinePoster spine={spine} />
                      </div>
                    )}
                    <button
                      type="button"
                      className={cn(
                        'case-spine',
                        spine.faceOut && 'opacity-0 focus-visible:opacity-100',
                      )}
                      aria-pressed={spine.entry === chosen}
                      tabIndex={stop ? 0 : -1}
                      onClick={() => {
                        if (!wasDrag()) setChosen(spine.entry === chosen ? null : spine.entry)
                      }}
                      onKeyDown={(e) => onKeyDown(e, spine.entry)}
                    >
                      <SpineLettering spine={spine} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      {shelves.length < MAX_SHELVES && (
        <Button
          variant="outline"
          onClick={() => change(addShelf(shelves, `Shelf ${shelves.length + 1}`), 'Shelf added')}
        >
          <Plus data-icon="inline-start" aria-hidden />
          Add a shelf
        </Button>
      )}

      {lifted && dragged && (
        <div
          aria-hidden
          className="case-item case-ghost"
          data-out={lifted.spine.faceOut || undefined}
          style={{
            ...spineStyle(lifted.spine),
            left: dragged.left,
            top: dragged.top,
            width: dragged.width,
            height: dragged.height,
          }}
        >
          {lifted.spine.faceOut && lifted.spine.posterUrl && (
            <img src={lifted.spine.posterUrl} alt="" className="size-full object-cover" />
          )}
        </div>
      )}

      {at && chosen && (
        <StyleBar
          spine={at.spine}
          shelf={at.shelf}
          shelves={shelves}
          first={at.index === 0}
          last={at.index === (shelves[at.shelf]?.spines.length ?? 0) - 1}
          onStep={(by) => step(chosen, by)}
          onShelf={(i) => toShelf(chosen, i)}
          onEdit={(edit) => change(editSpine(shelves, chosen, edit))}
          onPosterColor={() => {
            void posterColor(at.spine.posterUrl, at.spine.entry).then((color) =>
              change(editSpine(current.current, chosen, { color })),
            )
          }}
          onRemove={() => {
            setChosen(null)
            change(removeSpine(shelves, chosen), `${at.spine.title} removed from your showcase`)
          }}
          onClose={() => setChosen(null)}
        />
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>

      {adding !== null && (
        <AddTitlesDialog
          entries={entries.filter((e) => !find(shelves, e.id))}
          shelfName={shelves[adding]?.name}
          room={shelves.reduce((n, s) => n + MAX_SPINES - s.spines.length, 0)}
          onAdd={(picked) => {
            void add(adding, picked)
            setAdding(null)
          }}
          onClose={() => setAdding(null)}
        />
      )}
      {sharing && (
        <ShareDialog
          username={profile.username}
          shelves={shelves}
          onMadePublic={(ids) => {
            const next = shelves.map((s) => ({
              ...s,
              spines: s.spines.map((b) =>
                ids.includes(b.entry) ? { ...b, visibility: 'public' as const } : b,
              ),
            }))
            current.current = next
            setShelves(next)
          }}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  )
}

function StyleBar({
  spine,
  shelf,
  shelves,
  first,
  last,
  onStep,
  onShelf,
  onEdit,
  onPosterColor,
  onRemove,
  onClose,
}: {
  spine: Spine
  shelf: number
  shelves: ShelfOf[]
  first: boolean
  last: boolean
  onStep: (by: -1 | 1) => void
  onShelf: (shelf: number) => void
  onEdit: (edit: Partial<Spine>) => void
  onPosterColor: () => void
  onRemove: () => void
  onClose: () => void
}) {
  const note =
    spine.completed === false
      ? 'Not finished, so others don’t see it'
      : spine.visibility === 'private'
        ? 'Private, so only you see it'
        : spine.visibility === 'followers'
          ? 'Followers only'
          : null
  return (
    <section
      aria-label={`Style ${spine.title}`}
      className="bg-popover fixed inset-x-3 bottom-[calc(var(--tab-bar-top)+0.75rem-var(--pin-bottom))] z-40 mx-auto max-w-3xl space-y-3 rounded-2xl border p-3 shadow-[0_30px_60px_-20px_oklch(0.05_0.02_50/0.8)] sm:p-4 lg:bottom-5 lg:left-64"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate">
          <span className="font-display">{spine.title}</span>
          {note && <span className="text-muted-foreground ml-3 text-xs">{note}</span>}
        </p>
        <IconButton label="Remove from the showcase" onClick={onRemove}>
          <Trash2 aria-hidden />
        </IconButton>
        <IconButton label="Close" onClick={onClose}>
          <X aria-hidden />
        </IconButton>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <IconButton label="Move left" onClick={() => onStep(-1)} disabled={first}>
          <ArrowLeft aria-hidden />
        </IconButton>
        <IconButton label="Move right" onClick={() => onStep(1)} disabled={last}>
          <ArrowRight aria-hidden />
        </IconButton>
        <IconButton
          label="Taller"
          onClick={() => onEdit({ height: Math.min(MAX_HEIGHT, spine.height + 6) })}
          disabled={spine.height >= MAX_HEIGHT || spine.faceOut}
        >
          <ChevronUp aria-hidden />
        </IconButton>
        <IconButton
          label="Shorter"
          onClick={() => onEdit({ height: Math.max(MIN_HEIGHT, spine.height - 6) })}
          disabled={spine.height <= MIN_HEIGHT || spine.faceOut}
        >
          <ChevronDown aria-hidden />
        </IconButton>
        <Button
          variant={spine.faceOut ? 'default' : 'outline'}
          aria-pressed={spine.faceOut}
          onClick={() => onEdit({ faceOut: !spine.faceOut })}
        >
          Face out
        </Button>
        {spine.originalTitle && (
          <NativeSelect
            aria-label="Lettering"
            className="w-40"
            value={spine.lettering}
            onChange={(e) => onEdit({ lettering: e.target.value as Lettering })}
          >
            {Object.entries(LETTERING).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
        {shelves.length > 1 && (
          <NativeSelect
            aria-label="Shelf"
            className="max-w-48 min-w-32 flex-1"
            value={shelf}
            onChange={(e) => onShelf(Number(e.target.value))}
          >
            {shelves.map((s, i) => (
              <option key={i} value={i}>
                {s.name || `Shelf ${i + 1}`}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      <div role="group" aria-label="Colour" className="flex flex-wrap gap-1.5">
        {SWATCHES.map(({ name, color }) => (
          <button
            key={color}
            type="button"
            aria-label={name}
            aria-pressed={spine.color === color}
            onClick={() => onEdit({ color })}
            className="aria-pressed:ring-foreground size-9 rounded-full ring-offset-2 ring-offset-[var(--popover)] aria-pressed:ring-2"
            style={{ backgroundColor: color }}
          />
        ))}
        <Button variant="ghost" size="sm" className="h-9" onClick={onPosterColor}>
          Poster’s colour
        </Button>
      </div>
    </section>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  )
}
