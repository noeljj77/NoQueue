import { problem } from '@/lib/problem'
import { Check, Link2, Search, Users, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useMyProfile } from '@/features/account/queries'
import { tidyUsername } from '@/features/account/username'
import { useAuth } from '@/features/auth/AuthProvider'
import { FollowButton, PersonRow } from '@/features/social/ProfileActions'
import {
  useAcceptFollower,
  useFindProfiles,
  useFollowList,
  useMyFollowRequests,
  useMyOutgoingFollows,
  useRemoveFollower,
  useUnfollow,
} from '@/features/social/queries'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

export function FriendsPage() {
  const { configured, isTrial } = useAuth()
  if (isTrial) {
    return (
      <div className="space-y-8">
        <FriendsHeading />
        <EmptyState icon={Users} title="A trial keeps to itself">
          Nobody can find or follow a trial, and it can’t follow anyone. With a Google account you’d
          find friends by username here, follow them and see what you’ve both watched.
        </EmptyState>
      </div>
    )
  }
  if (!configured) {
    return (
      <div className="space-y-8">
        <FriendsHeading />
        <EmptyState icon={Users} title="Friends need an account">
          Sign in to find friends by username and follow them.
        </EmptyState>
      </div>
    )
  }
  return <LiveFriends />
}

/** The page's heading where there's nobody to find yet. */
function FriendsHeading() {
  return (
    <header>
      <h1 className="font-display text-4xl sm:text-5xl">Friends</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        People you follow, and what they choose to share.
      </p>
    </header>
  )
}

const failed = (what: string) => (e: Error) =>
  toast.error(`Couldn’t ${what}`, { description: problem(e) })

function LiveFriends() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const requests = useMyFollowRequests()
  const incoming = (requests.data ?? []).filter((r) => r.direction === 'incoming')
  // Open on Requests when someone is waiting, until the user picks a tab.
  const [tab, setTab] = useState<string | null>(null)
  const activeTab = tab ?? (incoming.length > 0 ? 'requests' : 'following')

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="font-display text-4xl sm:text-5xl">Friends</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Find people by username. Public profiles can be followed straight away; private ones get a
          request.
        </p>
        <InviteLink />
      </header>

      <div className="relative">
        <Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by username"
          aria-label="Search people by username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 pl-10 text-base"
        />
      </div>

      {q.trim().length > 0 ? (
        <PeopleSearch q={q} />
      ) : (
        <Tabs value={activeTab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="following">Following</TabsTrigger>
            <TabsTrigger value="followers">Followers</TabsTrigger>
            <TabsTrigger value="requests">
              Requests
              {incoming.length > 0 && (
                <span className="bg-primary text-primary-foreground ml-1.5 rounded-full px-1.5 text-xs tabular-nums">
                  {incoming.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="following" className="mt-4">
            <FollowingList userId={user?.id ?? null} />
          </TabsContent>
          <TabsContent value="followers" className="mt-4">
            <FollowersList userId={user?.id ?? null} />
          </TabsContent>
          <TabsContent value="requests" className="mt-4">
            <RequestsList />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

/** Your own profile's address: it survives signing in, so it works as an invitation. */
function InviteLink() {
  const profile = useMyProfile()
  const [copied, setCopied] = useState(false)
  if (!profile.data) return null
  const url = `${window.location.origin}/profile/${profile.data.username}`

  async function share() {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: 'NoQueue', url }).catch(() => undefined)
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.info('Your invite link', { description: url })
    }
  }

  return (
    <Button variant="outline" className="mt-5" onClick={() => void share()}>
      {copied ? (
        <Check data-icon="inline-start" aria-hidden />
      ) : (
        <Link2 data-icon="inline-start" aria-hidden />
      )}
      {copied ? 'Copied' : 'Invite someone'}
    </Button>
  )
}

function ListShell({
  loading,
  error,
  onRetry,
  empty,
  children,
}: {
  loading: boolean
  error: Error | null
  onRetry: () => void
  empty: string | null
  children: ReactNode
}) {
  if (loading)
    return (
      <div className="space-y-3" role="status" aria-label="Loading">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    )
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />
  if (empty)
    return (
      <p className="text-muted-foreground py-10 text-center text-sm [overflow-wrap:anywhere]">
        {empty}
      </p>
    )
  return <ul className="bg-card divide-border/60 divide-y rounded-2xl px-4">{children}</ul>
}

function PeopleSearch({ q }: { q: string }) {
  const debounced = useDebouncedValue(tidyUsername(q), 250)
  const found = useFindProfiles(debounced)
  const outgoing = useMyOutgoingFollows()
  const short = debounced.length < 2

  return (
    <section aria-label="People">
      {short ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          Type at least two letters of a username.
        </p>
      ) : (
        <ListShell
          loading={found.isPending}
          error={found.error}
          onRetry={() => void found.refetch()}
          empty={found.data?.length === 0 ? `Nobody’s username starts with “${debounced}”.` : null}
        >
          {found.data?.map((person) => (
            <PersonRow key={person.id} person={person}>
              <FollowButton person={person} status={outgoing.data?.get(person.id)} size="sm" />
            </PersonRow>
          ))}
        </ListShell>
      )}
    </section>
  )
}

function FollowingList({ userId }: { userId: string | null }) {
  const list = useFollowList(userId, 'following')
  const unfollow = useUnfollow()
  return (
    <ListShell
      loading={list.isPending}
      error={list.error}
      onRetry={() => void list.refetch()}
      empty={list.data?.length === 0 ? 'You’re not following anyone yet. Search above.' : null}
    >
      {list.data?.map((person) => (
        <PersonRow key={person.id} person={person}>
          <Button
            variant="outline"
            size="sm"
            disabled={unfollow.isPending}
            onClick={() =>
              unfollow.mutate(person.id, {
                onSuccess: () => toast.success(`Unfollowed @${person.username}`),
                onError: failed('unfollow'),
              })
            }
          >
            Unfollow
          </Button>
        </PersonRow>
      ))}
    </ListShell>
  )
}

function FollowersList({ userId }: { userId: string | null }) {
  const list = useFollowList(userId, 'followers')
  const outgoing = useMyOutgoingFollows()
  const removeFollower = useRemoveFollower()
  return (
    <ListShell
      loading={list.isPending}
      error={list.error}
      onRetry={() => void list.refetch()}
      empty={list.data?.length === 0 ? 'Nobody follows you yet.' : null}
    >
      {list.data?.map((person) => (
        <PersonRow key={person.id} person={person}>
          {!outgoing.data?.has(person.id) && (
            <FollowButton person={person} status={null} size="sm" />
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={removeFollower.isPending}
            onClick={() =>
              removeFollower.mutate(person.id, {
                onSuccess: () => toast.success(`@${person.username} no longer follows you`),
                onError: failed('remove that follower'),
              })
            }
          >
            Remove
          </Button>
        </PersonRow>
      ))}
    </ListShell>
  )
}

function RequestsList() {
  const requests = useMyFollowRequests()
  const accept = useAcceptFollower()
  const decline = useRemoveFollower()
  const cancel = useUnfollow()
  const incoming = (requests.data ?? []).filter((r) => r.direction === 'incoming')
  const outgoing = (requests.data ?? []).filter((r) => r.direction === 'outgoing')

  if (requests.isPending || requests.isError || (incoming.length === 0 && outgoing.length === 0)) {
    return (
      <ListShell
        loading={requests.isPending}
        error={requests.error}
        onRetry={() => void requests.refetch()}
        empty="No pending requests."
      >
        {null}
      </ListShell>
    )
  }

  return (
    <div className="space-y-8">
      {incoming.length > 0 && (
        <section aria-labelledby="req-in">
          <h2 id="req-in" className="mb-3 text-sm font-medium">
            Asking to follow you
          </h2>
          <ul className="bg-card divide-border/60 divide-y rounded-2xl px-4">
            {incoming.map((person) => (
              <PersonRow key={person.id} person={person}>
                <Button
                  size="sm"
                  disabled={accept.isPending}
                  // The promise, not mutate's callbacks: those are dropped if the list
                  // re-renders without this request before the save comes back.
                  onClick={() =>
                    accept
                      .mutateAsync(person.id)
                      .then(
                        () => toast.success(`@${person.username} now follows you`),
                        failed('accept'),
                      )
                  }
                >
                  <Check data-icon="inline-start" aria-hidden />
                  Accept
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={decline.isPending}
                  onClick={() =>
                    decline
                      .mutateAsync(person.id)
                      .then(() => toast.success('Request declined'), failed('decline'))
                  }
                  aria-label={`Decline @${person.username}`}
                >
                  <X aria-hidden />
                </Button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
      {outgoing.length > 0 && (
        <section aria-labelledby="req-out">
          <h2 id="req-out" className="mb-3 text-sm font-medium">
            Waiting on
          </h2>
          <ul className="bg-card divide-border/60 divide-y rounded-2xl px-4">
            {outgoing.map((person) => (
              <PersonRow key={person.id} person={person}>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cancel.isPending}
                  onClick={() =>
                    cancel.mutate(person.id, {
                      onSuccess: () => toast.success('Request cancelled'),
                      onError: failed('cancel'),
                    })
                  }
                >
                  Cancel request
                </Button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
