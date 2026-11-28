import type { MetaResponse } from '@catalog/contract'
import { FilterBar, FilterField, type FilterChip } from '@/components/filters/FilterBar'
import { NativeSelect } from '@/components/ui/native-select'
import { languageName, regionName } from '@/lib/format'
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

function genreList(meta: MetaResponse | undefined, kind: CatalogFilters['kind']) {
  if (!meta) return []
  if (kind === 'movie') return meta.genres.movie
  if (kind === 'series') return meta.genres.series
  return []
}

function FilterFields({ filters, browsing, onChange }: Omit<PanelProps, 'onClear'>) {
  const meta = useCatalogMeta()
  const genres = genreList(meta.data, filters.kind)
  const common = new Set(COMMON_LANGUAGES.map((l) => l.code))
  const otherLanguages = (meta.data?.languages ?? []).filter((l) => !common.has(l.code))

  return (
    <>
      <FilterField label="Original language">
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
      </FilterField>
      <FilterField label="Year">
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
      </FilterField>
      {genres.length > 0 && (
        <FilterField label="Genre">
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
        </FilterField>
      )}
      {browsing && meta.data && (
        <FilterField label="Country">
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
        </FilterField>
      )}
      {browsing && (
        <FilterField label="Sort by">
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
        </FilterField>
      )}
    </>
  )
}

export function CatalogFilterPanel({ filters, browsing, onChange, onClear }: PanelProps) {
  const meta = useCatalogMeta()
  const chips: FilterChip[] = []
  const chip = (key: string, label: string, patch: FilterPatch) =>
    chips.push({ key, label, onRemove: () => onChange(patch) })

  if (filters.language)
    chip('lang', languageName(filters.language) ?? filters.language, { lang: undefined })
  if (filters.year) chip('year', String(filters.year), { year: undefined })
  if (filters.genre) {
    const name = genreList(meta.data, filters.kind).find((g) => g.id === filters.genre)?.name
    chip('genre', name ?? 'Genre', { genre: undefined })
  }
  if (browsing && filters.country)
    chip('country', regionName(filters.country), { country: undefined })
  if (browsing && filters.sort !== 'popularity')
    chip('sort', SORT_LABELS[filters.sort], { sort: undefined })

  return (
    <FilterBar
      title="Catalogue filters"
      description="These narrow the catalogue, not your library."
      fields={<FilterFields filters={filters} browsing={browsing} onChange={onChange} />}
      chips={chips}
      onClear={onClear}
    />
  )
}
