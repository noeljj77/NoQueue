import { problem } from '@/lib/problem'
import {
  Ban,
  Check,
  Clock,
  Ellipsis,
  Flag,
  UserMinus,
  UserPlus,
  UserRoundCheck,
} from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { UserAvatar } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  useBlock,
  useFollow,
  useRemoveFollower,
  useReport,
  useUnblock,
  useUnfollow,
  type ReportInput,
} from './queries'
import { Spines } from '@/components/feedback/ShelfLoader'

const failed = (what: string) => (error: Error) =>
  toast.error(`Couldn’t ${what}`, { description: problem(error) })

interface FollowTarget {
  id: string
  username: string
  profile_visibility: 'private' | 'public'
}

/** Follow / Request / Requested / Following, decided by the database on insert. */
export function FollowButton({
  person,
  status,
  size = 'default',
}: {
  person: FollowTarget
  status: 'pending' | 'accepted' | null | undefined
  size?: 'default' | 'sm'
}) {
  const follow = useFollow()
  const unfollow = useUnfollow()
  const busy = follow.isPending || unfollow.isPending

  if (status === 'accepted') {
    return (
      <Button
        key={status}
        variant="outline"
        size={size}
        disabled={busy}
        onClick={() =>
          unfollow.mutate(person.id, {
            onSuccess: () => toast.success(`Unfollowed @${person.username}`),
            onError: failed('unfollow'),
          })
        }
        className="group/follow"
        aria-label={`Following @${person.username}. Unfollow`}
      >
        <UserRoundCheck
          data-icon="inline-start"
          aria-hidden
          className="group-hover/follow:hidden"
        />
        <UserMinus
          data-icon="inline-start"
          aria-hidden
          className="hidden group-hover/follow:block"
        />
        <span className="group-hover/follow:hidden">Following</span>
        <span className="hidden group-hover/follow:inline">Unfollow</span>
      </Button>
    )
  }
  if (status === 'pending') {
    return (
      <Button
        key={status}
        variant="outline"
        size={size}
        disabled={busy}
        onClick={() =>
          unfollow.mutate(person.id, {
            onSuccess: () => toast.success('Request cancelled'),
            onError: failed('cancel the request'),
          })
        }
        aria-label={`Follow request sent to @${person.username}. Cancel request`}
      >
        <Clock data-icon="inline-start" aria-hidden />
        Requested
      </Button>
    )
  }
  const isPrivate = person.profile_visibility === 'private'
  return (
    <Button
      key="follow"
      size={size}
      disabled={busy}
      onClick={() =>
        follow.mutate(person.id, {
          onSuccess: () =>
            toast.success(
              isPrivate ? `Request sent to @${person.username}` : `Following @${person.username}`,
            ),
          onError: failed('follow'),
        })
      }
    >
      {busy ? <Spines /> : <UserPlus data-icon="inline-start" aria-hidden />}
      {isPrivate ? 'Request to follow' : 'Follow'}
    </Button>
  )
}

/** Overflow menu on someone else's profile: remove follower, block, report. */
export function ProfileMenu({
  person,
  followsMe,
  blocked,
}: {
  person: { id: string; username: string }
  followsMe: boolean
  blocked: boolean
}) {
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [reporting, setReporting] = useState(false)
  const block = useBlock()
  const unblock = useUnblock()
  const removeFollower = useRemoveFollower()

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label={`More for @${person.username}`}>
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {followsMe && (
            <DropdownMenuItem
              onSelect={() =>
                removeFollower.mutate(person.id, {
                  onSuccess: () => toast.success(`@${person.username} no longer follows you`),
                  onError: failed('remove that follower'),
                })
              }
            >
              <UserMinus aria-hidden />
              Remove follower
            </DropdownMenuItem>
          )}
          {blocked ? (
            <DropdownMenuItem
              onSelect={() =>
                unblock.mutate(person.id, {
                  onSuccess: () => toast.success(`Unblocked @${person.username}`),
                  onError: failed('unblock'),
                })
              }
            >
              <Check aria-hidden />
              Unblock
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => setConfirmBlock(true)}>
              <Ban aria-hidden />
              Block
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setReporting(true)}>
            <Flag aria-hidden />
            Report
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={`Block @${person.username}?`}
        description="They won’t be able to find your profile, see anything you share, or follow you. Any follows between you are removed. They aren’t told."
        confirmLabel="Block"
        onConfirm={() =>
          block.mutate(person.id, {
            onSuccess: () => toast.success(`Blocked @${person.username}`),
            onError: failed('block'),
          })
        }
      />
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        target={{ userId: person.id, contentType: 'profile' }}
        username={person.username}
      />
    </>
  )
}

const REASONS = [
  'Spam or fake account',
  'Harassment',
  'Inappropriate images or text',
  'Something else',
]

export function ReportDialog({
  open,
  onOpenChange,
  target,
  username,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: Omit<ReportInput, 'reason'>
  username: string
}) {
  const [reason, setReason] = useState(REASONS[0] as string)
  const [details, setDetails] = useState('')
  const report = useReport()
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = [reason, details.trim()].filter(Boolean).join(': ').slice(0, 1000)
    report.mutate(
      { ...target, reason: text },
      {
        onSuccess: () => {
          toast.success('Report sent', {
            description: 'Thanks. It’s private to you and the app’s admin.',
          })
          setReason(REASONS[0] as string)
          setDetails('')
          onOpenChange(false)
        },
        onError: failed('send the report'),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Report {target.contentType === 'collection' ? 'this collection' : `@${username}`}
          </DialogTitle>
          <DialogDescription>
            Only you and the app’s admin see reports. @{username} isn’t told who reported them.
          </DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} onSubmit={submit} className="grid gap-4">
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">What’s wrong?</legend>
            {REASONS.map((r) => (
              <label
                key={r}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm',
                  reason === r && 'border-primary bg-primary/8',
                )}
              >
                <input
                  type="radio"
                  name={`${id}-reason`}
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-primary"
                />
                {r}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-details`}>Details (optional)</Label>
            <textarea
              id={`${id}-details`}
              rows={3}
              maxLength={800}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 rounded-xl border px-3 py-2 text-sm focus-visible:ring-3 focus-visible:outline-none"
            />
          </div>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={report.isPending}>
            {report.isPending && <Spines />}
            Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** One person in a list: avatar, names, link to their profile, and trailing actions. */
export function PersonRow({
  person,
  children,
}: {
  person: { username: string; display_name: string; avatar_url: string | null }
  children?: ReactNode
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <UserAvatar name={person.display_name} src={person.avatar_url} className="size-10" />
      <Link
        to={`/profile/${person.username}`}
        className="min-w-0 flex-1 rounded-sm outline-offset-4 hover:underline"
      >
        <span className="block truncate text-sm font-medium">{person.display_name}</span>
        <span className="text-muted-foreground block truncate text-xs">@{person.username}</span>
      </Link>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </li>
  )
}
