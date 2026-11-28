import type { MetaResponse } from '@catalog/contract'
import { SlidersHorizontal, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'
import { NativeSelect } from '@/components/ui/native-select'
import { languageName } from '@/lib/format'
import { useCatalogMeta } from './queries'
import {
  COMMON_LANGUAGES,
  SORT_LABELS,
  yearOptions,
  type CatalogFilters,
  type FILTER_PARAMS,
} from './searchFilters'

export type FilterPatch = Partial<Record<(typeof FILTER_PARAMS)[number], string | undefined>>

interface PanelProps {
  filters: CatalogFilters
  /** Browsing (empty search box) adds country and sort, which provider search can't do. */
  browsing: boolean
  onChange: (patch: FilterPatch) => void
  onClear: () => void
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
const regionName = (code: string) => {
  try {
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

function genreList(meta: MetaResponse | undefined, kind: CatalogFilters['kind']) {
  if (!meta) return []
  if (kind === 'movie') return meta.genres.movie
  if (kind === 'series') return meta.genres.series
  return []
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="text-muted-foreground block text-xs">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

function FilterFields({ filters, browsing, onChange }: Omit<PanelProps, 'onClear'>) {
  const meta = useCatalogMeta()
  const genres = genreList(meta.data, filters.kind)
  const common = new Set(COMMON_LANGUAGES.map((l) => l.code))
  const otherLanguages = (meta.data?.languages ?? []).filter((l) => !common.has(l.code))

  return (
    <>
      <Field label="Original language">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.language ?? ''}
            onChange={(e) => onChange({ lang: e.target.value || undefined })}
          >
            <option value="">Any language</option>
            <optgroup label="Common">
              {COMMON_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </optgroup>
            {otherLanguages.length > 0 && (
              <optgroup label="All languages">
                {otherLanguages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            )}
          </NativeSelect>
        )}
      </Field>
      <Field label="Year">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.year ?? ''}
            onChange={(e) => onChange({ year: e.target.value || undefined })}
          >
            <option value="">Any year</option>
            {yearOptions().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      {genres.length > 0 && (
        <Field label="Genre">
          {(id) => (
            <NativeSelect
              id={id}
              value={filters.genre ?? ''}
              onChange={(e) => onChange({ genre: e.target.value || undefined })}
            >
              <option value="">Any genre</option>
              {genres.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
      {browsing && meta.data && (
        <Field label="Country">
          {(id) => (
            <NativeSelect
              id={id}
              value={filters.country ?? ''}
              onChange={(e) => onChange({ country: e.target.value || undefined })}
            >
              <option value="">Any country</option>
              {meta.data.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
      {browsing && (
        <Field label="Sort by">
          {(id) => (
            <NativeSelect
              id={id}
              value={filters.sort}
              onChange={(e) =>
                onChange({ sort: e.target.value === 'popularity' ? undefined : e.target.value })
              }
            >
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
    </>
  )
}

interface Chip {
  key: string
  label: string
  patch: FilterPatch
}

function activeChips(
  filters: CatalogFilters,
  browsing: boolean,
  meta: MetaResponse | undefined,
): Chip[] {
  const chips: Chip[] = []
  if (filters.language)
    chips.push({
      key: 'lang',
      label: languageName(filters.language) ?? filters.language,
      patch: { lang: undefined },
    })
  if (filters.year)
    chips.push({ key: 'year', label: String(filters.year), patch: { year: undefined } })
  if (filters.genre) {
    const name = genreList(meta, filters.kind).find((g) => g.id === filters.genre)?.name
    chips.push({ key: 'genre', label: name ?? 'Genre', patch: { genre: undefined } })
  }
  if (browsing && filters.country)
    chips.push({
      key: 'country',
      label: regionName(filters.country),
      patch: { country: undefined },
    })
  if (browsing && filters.sort !== 'popularity')
    chips.push({ key: 'sort', label: SORT_LABELS[filters.sort], patch: { sort: undefined } })
  return chips
}

export function CatalogFilterPanel({ filters, browsing, onChange, onClear }: PanelProps) {
  const meta = useCatalogMeta()
  const chips = activeChips(filters, browsing, meta.data)

  return (
    <div className="space-y-4">
      {/* Desktop: the filters sit in one row under the type toggle. */}
      <fieldset className="hidden gap-3 md:grid md:grid-cols-3 lg:grid-cols-5">
        <legend className="sr-only">Catalogue filters</legend>
        <FilterFields filters={filters} browsing={browsing} onChange={onChange} />
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {/* Phone: the same filters in a bottom drawer. */}
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline" className="md:hidden">
              <SlidersHorizontal data-icon="inline-start" aria-hidden />
              Filters
              {chips.length > 0 && (
                <span className="bg-primary text-primary-foreground grid size-5 place-items-center rounded-full text-xs tabular-nums">
                  {chips.length}
                </span>
              )}
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Catalogue filters</DrawerTitle>
              <DrawerDescription>These narrow the catalogue, not your library.</DrawerDescription>
            </DrawerHeader>
            <fieldset className="grid gap-4 px-4">
              <legend className="sr-only">Catalogue filters</legend>
              <FilterFields filters={filters} browsing={browsing} onChange={onChange} />
            </fieldset>
            <DrawerFooter className="flex-row">
              <Button
                variant="ghost"
                className="flex-1"
                onClick={onClear}
                disabled={chips.length === 0}
              >
                Clear all
              </Button>
              <DrawerClose asChild>
                <Button className="flex-1">Show results</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>

        {chips.length > 0 && (
          <ul className="contents" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={() => onChange(chip.patch)}
                  aria-label={`Remove filter: ${chip.label}`}
                  className="bg-primary/12 text-foreground hover:bg-primary/20 inline-flex h-9 items-center gap-1.5 rounded-full pr-2.5 pl-3.5 text-sm transition-colors"
                >
                  {chip.label}
                  <X aria-hidden className="text-muted-foreground size-3.5" />
                </button>
              </li>
            ))}
            <li>
              <Button variant="link" size="sm" onClick={onClear} className="hidden md:inline-flex">
                Clear all
              </Button>
            </li>
          </ul>
        )}
      </div>
    </div>
  )
}
