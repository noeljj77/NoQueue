import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { regularSeasons, type EpisodeSource, type Listed } from './soFar'

export interface SoFarForm {
  type: 'keep' | 'none' | 'all' | 'upTo'
  season: number
  /** Raw input text, or the number chosen. */
  episode: string
}

const LABELS = {
  keep: 'Leave as is',
  none: 'Not started',
  all: 'All of it',
  upTo: 'Up to…',
} as const

/** "How far have you watched?" for a series, inside the add/edit dialog. */
export function SoFarField({
  source,
  value,
  episodes,
  episodesFailed,
  onChange,
  watched,
  isNew,
  error,
}: {
  source: EpisodeSource
  value: SoFarForm
  /** The chosen season's aired episodes: undefined while loading, null when there's no list. */
  episodes: Listed[] | null | undefined
  episodesFailed: boolean
  onChange: (value: SoFarForm) => void
  /** Episodes marked so far, for an existing entry. */
  watched: number
  isNew: boolean
  error: string | null
}) {
  const id = useId()
  const seasons = regularSeasons(source)
  const choices = isNew
    ? (['none', 'upTo', 'all'] as const)
    : (['keep', 'none', 'upTo', 'all'] as const)
  // With nothing to list (a hand-added title without a total, or no connection), it is typed.
  const typed = (!source.ref && !source.total && seasons.length === 0) || episodesFailed
  const episodeProps = {
    id: `${id}-episode`,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  }
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">
        How far have you watched?
        {!isNew && (
          <span className="text-muted-foreground font-normal tabular-nums">
            {' '}
            {watched}
            {source.total ? ` of ${source.total}` : ''} marked
          </span>
        )}
      </legend>
      <ToggleGroup
        type="single"
        aria-label="How far have you watched?"
        value={value.type}
        onValueChange={(type) => type && onChange({ ...value, type: type as SoFarForm['type'] })}
        className={
          isNew ? 'grid w-full grid-cols-3 gap-2' : 'grid w-full grid-cols-2 gap-2 sm:grid-cols-4'
        }
      >
        {choices.map((choice) => (
          <ToggleGroupItem
            key={choice}
            value={choice}
            className="data-[state=on]:border-primary data-[state=on]:bg-primary/10 h-11 w-full rounded-xl border px-2 text-sm"
          >
            {LABELS[choice]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {value.type === 'upTo' && (
        <div className="mt-1 flex flex-col gap-3 sm:flex-row">
          {seasons.length > 1 && (
            <div className="grid min-w-0 flex-1 gap-1.5">
              <Label htmlFor={`${id}-season`}>Season</Label>
              <NativeSelect
                id={`${id}-season`}
                value={value.season}
                onChange={(e) =>
                  onChange({ ...value, season: Number(e.target.value), episode: '' })
                }
              >
                {seasons.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="grid min-w-0 flex-1 gap-1.5">
            <Label htmlFor={`${id}-episode`}>Last episode watched</Label>
            {typed ? (
              <Input
                {...episodeProps}
                inputMode="numeric"
                placeholder="e.g. 4"
                value={value.episode}
                onChange={(e) => onChange({ ...value, episode: e.target.value })}
              />
            ) : (
              <NativeSelect
                {...episodeProps}
                disabled={!episodes?.length}
                value={
                  episodes?.some((e) => String(e.number) === value.episode) ? value.episode : ''
                }
                onChange={(e) => onChange({ ...value, episode: e.target.value })}
              >
                <option value="" disabled>
                  {episodes === undefined
                    ? 'Loading episodes…'
                    : episodes?.length
                      ? 'Choose an episode'
                      : 'No episodes yet'}
                </option>
                {/* The number first, so typing it finds the episode in a long list. */}
                {episodes?.map((e) => (
                  <option key={e.number} value={e.number}>
                    {e.title ? `${e.number}. ${e.title}` : e.number}
                  </option>
                ))}
              </NativeSelect>
            )}
          </div>
        </div>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </fieldset>
  )
}
