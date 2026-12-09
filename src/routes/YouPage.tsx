import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { youNav } from '@/components/layout/nav'
import { UserAvatar } from '@/components/layout/UserMenu'
import { useIdentity } from '@/features/account/useIdentity'
import { useWaitingRequests } from '@/features/social/queries'

/** Your profile and everything that isn't a tab of its own on a phone. */
export function YouPage() {
  const identity = useIdentity()
  const waiting = useWaitingRequests()
  return (
    <div className="max-w-xl space-y-6">
      <h1 className="font-display text-4xl sm:text-5xl">You</h1>

      {identity && (
        <Link
          to={`/profile/${identity.username}`}
          className="bg-card hover:bg-accent flex items-center gap-4 rounded-2xl p-4 transition-colors"
        >
          <UserAvatar
            name={identity.displayName}
            src={identity.avatarUrl}
            className="size-14 shrink-0"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{identity.displayName}</span>
            <span className="text-muted-foreground block truncate text-sm">
              @{identity.username} · Your profile
            </span>
          </span>
          <ChevronRight aria-hidden className="text-muted-foreground size-5 shrink-0" />
        </Link>
      )}

      {youNav.map((group, index) => (
        <ul key={index} className="bg-card divide-border divide-y overflow-hidden rounded-2xl">
          {group.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="hover:bg-accent flex h-13 items-center gap-3.5 px-4 transition-colors"
              >
                <item.icon aria-hidden className="text-muted-foreground size-5 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.to === '/friends' && waiting && (
                  <span>
                    <span aria-hidden className="bg-primary block size-2 rounded-full" />
                    <span className="sr-only">, someone is waiting for an answer</span>
                  </span>
                )}
                <ChevronRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}
