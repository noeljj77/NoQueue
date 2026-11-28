import { UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { secondaryNav } from '@/components/layout/nav'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { sampleProfile } from '@/dev/fixtures'
import { cn } from '@/lib/utils'

/** Mobile account menu: profile and the secondary destinations. */
export function UserMenu() {
  const profile = sampleProfile
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="grid size-11 place-items-center rounded-full"
      >
        <UserAvatar name={profile.displayName} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="text-foreground block text-sm font-medium">{profile.displayName}</span>
          <span className="text-muted-foreground block text-xs">@{profile.username}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={`/profile/${profile.username}`}>
            <UserRound aria-hidden />
            Your profile
          </Link>
        </DropdownMenuItem>
        {secondaryNav.map((item) => (
          <DropdownMenuItem key={item.to} asChild>
            <Link to={item.to}>
              <item.icon aria-hidden />
              {item.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function UserAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <Avatar className={cn('[container-type:inline-size]', className ?? 'size-9')}>
      <AvatarFallback className="bg-secondary text-secondary-foreground text-[clamp(0.75rem,36cqi,2rem)] font-medium">
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
