import { Link } from 'react-router'
import { useShowcase } from './queries'
import { asSeenBy } from './showcase'
import { ShowcaseView } from './ShowcaseView'

/** The showcase as a section of a profile. Nothing when there isn't one to see. */
export function ProfileShowcase({
  username,
  audience = 'owner',
  own = false,
}: {
  username: string
  /** Whose eyes to preview it through, on one's own profile. */
  audience?: 'owner' | 'follower' | 'visitor'
  own?: boolean
}) {
  const { data } = useShowcase(username)
  const showcase = data && audience !== 'owner' ? asSeenBy(data, audience) : data
  if (!showcase) return null
  return (
    <section aria-labelledby="sec-showcase">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="sec-showcase" className="font-display text-2xl">
          Showcase
        </h2>
        {own && audience === 'owner' && (
          <Link
            to="/showcase"
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
          >
            Arrange
          </Link>
        )}
      </div>
      <ShowcaseView showcase={showcase} links heading="h3" />
    </section>
  )
}
