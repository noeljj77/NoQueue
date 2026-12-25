import { QUERY_LIMIT } from '@/features/catalog/searchFilters'
import { Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { cn } from '@/lib/utils'

/**
 * Header search. Submitting opens /search with the query; "/" focuses it from
 * anywhere that isn't already a text field.
 */
export function GlobalSearchField({ className }: { className?: string }) {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
    setQuery('')
    inputRef.current?.blur()
  }

  return (
    <form
      role="search"
      aria-label="Catalogue"
      onSubmit={onSubmit}
      className={cn('relative', className)}
    >
      <label htmlFor="global-search" className="sr-only">
        Search films, series and anime
      </label>
      <Search
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
      />
      <input
        ref={inputRef}
        id="global-search"
        type="search"
        maxLength={QUERY_LIMIT}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search films, series, anime…"
        autoComplete="off"
        className="border-input bg-card/70 placeholder:text-muted-foreground focus:border-ring focus:ring-ring/25 h-11 w-full rounded-xl border pr-12 pl-10 text-sm focus:ring-3 focus:outline-none focus-visible:outline-none"
      />
      <kbd
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border px-1.5 py-0.5 font-sans text-xs sm:block"
      >
        /
      </kbd>
    </form>
  )
}
