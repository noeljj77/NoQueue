import type { Person } from '@catalog/contract'
import { UserRound } from 'lucide-react'

const ROLES: Record<string, string> = {
  Acting: 'Actor',
  Directing: 'Director',
  Writing: 'Writer',
  Production: 'Producer',
}

/** People whose name matched: one tap shows everything they're in. */
export function PeopleRow({
  people,
  onOpen,
}: {
  people: Person[]
  onOpen: (person: Person) => void
}) {
  if (people.length === 0) return null
  return (
    <section aria-label="People" className="min-w-0">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {people.map((person) => (
          <li key={person.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onOpen(person)}
              className="hover:bg-accent/60 focus-visible:ring-ring flex items-center gap-3 rounded-full border py-1.5 pr-4 pl-1.5 text-left transition-colors outline-none focus-visible:ring-2"
            >
              <span className="bg-muted grid size-9 shrink-0 place-items-center overflow-hidden rounded-full">
                {person.photoUrl ? (
                  <img src={person.photoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <UserRound aria-hidden className="text-muted-foreground size-4" />
                )}
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-medium">{person.name}</span>
                {person.role && (
                  <span className="text-muted-foreground block text-xs">
                    {ROLES[person.role] ?? person.role}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
