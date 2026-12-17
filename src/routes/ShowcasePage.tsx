import { GalleryVerticalEnd } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { useMyProfile, type ProfileRow } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMyLibrary, type LibraryEntry } from '@/features/library/queries'
import { firstArrangement } from '@/features/showcase/fill'
import { useMyShowcase } from '@/features/showcase/queries'
import { ShowcaseEditor } from '@/features/showcase/ShowcaseEditor'
import { UNLOCK_AT, type Showcase } from '@/features/showcase/showcase'
import { useProfileContent } from '@/features/social/queries'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

export function ShowcasePage() {
  const { configured } = useAuth()
  if (!configured)
    return (
      <Shell>
        <EmptyState icon={GalleryVerticalEnd} title="A showcase needs an account">
          Sign in to arrange your finished titles on a shelf of your own.
        </EmptyState>
      </Shell>
    )
  return <AccountShowcase />
}

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="space-y-8">
    <header>
      <h1 className="font-display text-4xl sm:text-5xl">Your showcase</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        What you’ve finished, on shelves of your own to show people.
      </p>
    </header>
    {children}
  </div>
)

function AccountShowcase() {
  const profile = useMyProfile()
  const library = useMyLibrary()
  const showcase = useMyShowcase()
  const content = useProfileContent(profile.data?.id ?? null)
  const failed = [profile, library, showcase, content].find((q) => q.isError)

  if (failed?.error)
    return (
      <Shell>
        <ErrorState message={failed.error.message} onRetry={() => void failed.refetch()} />
      </Shell>
    )
  if (!profile.data || !library.data || !content.data || showcase.data === undefined)
    return (
      <Shell>
        <ShelfLoader label="Setting out the showcase…" className="min-h-[60dvh]" />
      </Shell>
    )

  const finished = library.data.filter((e) => e.status === 'completed')
  if (!showcase.data && finished.length < UNLOCK_AT)
    return (
      <Shell>
        <EmptyState
          icon={GalleryVerticalEnd}
          title={`${finished.length} of ${UNLOCK_AT}`}
          action={
            <Button asChild>
              <Link to="/search">Find a title</Link>
            </Button>
          }
        >
          Finish or mark {UNLOCK_AT} titles as completed, and you can arrange them on a shelf of
          your own to show people.
        </EmptyState>
      </Shell>
    )
  return (
    <Ready
      profile={profile.data}
      finished={finished}
      showcase={showcase.data}
      topTen={content.data.favorites}
    />
  )
}

/** The editor keeps its own copy from here on; later refetches don't disturb it. */
function Ready({
  profile,
  finished,
  showcase,
  topTen,
}: {
  profile: ProfileRow
  finished: LibraryEntry[]
  showcase: Showcase | null
  topTen: string[]
}) {
  const [start] = useState(() => ({
    shelves: showcase?.shelves ?? firstArrangement(finished, topTen),
    unsaved: !showcase,
  }))
  return (
    <ShowcaseEditor
      profile={profile}
      entries={finished}
      initial={start.shelves}
      unsaved={start.unsaved}
    />
  )
}
