import type { LucideIcon } from 'lucide-react'
import { Search } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Button } from '@/components/ui/button'

interface SectionEmptyPageProps {
  title: string
  icon: LucideIcon
  emptyTitle: string
  description: string
}

/** A section whose content depends on the database; shows its teaching empty state. */
export function SectionEmptyPage({ title, icon, emptyTitle, description }: SectionEmptyPageProps) {
  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
      <EmptyState
        icon={icon}
        title={emptyTitle}
        action={
          <Button asChild>
            <Link to="/search">
              <Search data-icon="inline-start" aria-hidden />
              Find a title
            </Link>
          </Button>
        }
      >
        {description}
      </EmptyState>
    </div>
  )
}
