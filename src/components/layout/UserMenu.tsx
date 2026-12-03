import { LogOut, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { secondaryNav } from '@/components/layout/nav'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useIdentity } from '@/features/account/useIdentity'
import { useWaitingRequests } from '@/features/social/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { useEndTrial } from '@/features/trial/useEndTrial'
import { cn } from '@/lib/utils'

/** Mobile account menu: profile, secondary destinations, sign out. */
export function UserMenu() {
  const identity = useIdentity()
  const { session, isTrial } = useAuth()
  const signOut = useSignOut()
  const waiting = useWaitingRequests()
  if (!identity)
    return <div aria-hidden className="bg-secondary size-9 animate-pulse rounded-full" />

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="relative grid size-11 place-items-center rounded-full">
        <UserAvatar name={identity.displayName} src={identity.avatarUrl} />
        {waiting && (
          <span
            aria-hidden
            className="bg-primary ring-background absolute top-0.5 right-0.5 size-2.5 rounded-full ring-2"
          />
        )}
        <span className="sr-only">
          Account menu{waiting ? ', someone is waiting for an answer' : ''}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="text-foreground block text-sm font-medium">{identity.displayName}</span>
          <span className="text-muted-foreground block text-xs">@{identity.username}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={`/profile/${identity.username}`}>
            <UserRound aria-hidden />
            Your profile
          </Link>
        </DropdownMenuItem>
        {secondaryNav.map((item) => (
          <DropdownMenuItem key={item.to} asChild>
            <Link to={item.to}>
              <item.icon aria-hidden />
              {item.label}
              {item.to === '/friends' && waiting && (
                <span className="ml-auto">
                  <span aria-hidden className="bg-primary block size-2 rounded-full" />
                  <span className="sr-only">, someone is waiting for an answer</span>
                </span>
              )}
            </Link>
          </DropdownMenuItem>
        ))}
        {session && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>
              <LogOut aria-hidden />
              {isTrial ? 'End trial' : 'Sign out'}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSignOut() {
  const { signOut, isTrial } = useAuth()
  const navigate = useNavigate()
  const endTrial = useEndTrial()
  // A trial can't be signed back into, so leaving it ends it.
  if (isTrial) return endTrial.end
  return async () => {
    try {
      await signOut()
      navigate('/', { replace: true })
    } catch (error) {
      toast.error('Couldn’t sign out', {
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string
  src?: string | null
  className?: string
}) {
  const initials = name
    .split(/\s+/)
    // First letter or digit of each word, so "Alex (test)" gives "AT", not "A(".
    .map((part) => Array.from(part).find((char) => /[\p{L}\p{N}]/u.test(char)) ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <Avatar className={cn('[container-type:inline-size]', className ?? 'size-9')}>
      {src && <AvatarImage src={src} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className="bg-secondary text-secondary-foreground text-[clamp(0.75rem,36cqi,2rem)] font-medium">
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
