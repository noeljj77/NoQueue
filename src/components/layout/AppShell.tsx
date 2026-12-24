import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { BandProvider, TitleBand } from '@/components/layout/band'
import type { Band } from '@/components/layout/useTitleBand'
import { useVisibleEdges } from '@/components/layout/useVisibleEdges'
import { GlobalSearchField } from '@/components/layout/GlobalSearchField'
import { primaryNav, secondaryNav, type NavItem } from '@/components/layout/nav'
import { PhoneHeader, TabBar } from '@/components/layout/PhoneChrome'
import { UserAvatar, useSignOut } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useMyProfile } from '@/features/account/queries'
import { SetUp } from '@/features/account/SetUp'
import { useWaitingRequests } from '@/features/social/queries'
import { useIdentity } from '@/features/account/useIdentity'
import { PickImport } from '@/features/landing/PickImport'
import { ThemeSync } from '@/features/preferences/ThemeSync'
import { useAuth } from '@/features/auth/AuthProvider'
import { SampleImport } from '@/features/trial/SampleImport'
import { TrialBar, TrialEnding } from '@/features/trial/TrialBar'
import { cn } from '@/lib/utils'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

const COLLAPSE_KEY = 'noqueue-rail-collapsed'

/**
 * Signed-in layout. Desktop: a collapsible glass rail floating over the page,
 * search above the content. Phone: a header that only appears once the page
 * scrolls, and a floating tab bar. Content keeps a generous central column.
 */
export function AppShell() {
  const location = useLocation()
  const still = useReducedMotion()
  useVisibleEdges()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const profile = useMyProfile()
  const { isTrial } = useAuth()
  // A trial never chooses a name: nobody else can see it anyway.
  const needsSetUp = profile.data && !profile.data.is_set_up && !isTrial ? profile.data : null
  const onSearchPage = location.pathname.startsWith('/search')
  const [band, setBandState] = useState<Band | null>(null)
  const setBand = useCallback(
    (next: Band | null) =>
      setBandState((current) =>
        current && next && current.hue === next.hue && current.bottom === next.bottom
          ? current
          : next,
      ),
    [],
  )

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  return (
    <div data-shell className="relative isolate min-h-dvh lg:grid lg:grid-cols-[auto_1fr]">
      <TitleBand band={band} />
      <ThemeSync />
      {!needsSetUp && <PickImport />}
      {!needsSetUp && <SampleImport />}
      <a
        href="#main"
        className="bg-primary text-primary-foreground fixed top-[calc(env(safe-area-inset-top)+0.75rem)] left-3 z-[60] -translate-y-20 rounded-lg px-4 py-2 text-sm font-medium focus:translate-y-0"
      >
        Skip to content
      </a>

      <DesktopRail collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />

      <div className="flex min-w-0 flex-col">
        <PhoneHeader />
        <div aria-hidden className="h-12 shrink-0 lg:hidden" />

        {/* Desktop search, above the page rather than pinned over it. */}
        {!onSearchPage && (
          <div className="hidden h-18 items-center px-10 pt-3.5 lg:flex">
            <GlobalSearchField className="w-full max-w-xl" />
          </div>
        )}

        {isTrial && <TrialBar />}
        {isTrial && <TrialEnding />}

        <m.main
          id="main"
          key={location.pathname}
          // Asked for less motion: the page is simply there.
          initial={still ? false : { opacity: 0.35, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-[calc(var(--tab-bar-top)+2.5rem)] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16"
        >
          <BandProvider onChange={setBand}>
            <Suspense fallback={<ShelfLoader />}>
              {needsSetUp ? <SetUp profile={needsSetUp} /> : <Outlet />}
            </Suspense>
          </BandProvider>
        </m.main>
      </div>

      <TabBar />
    </div>
  )
}

function DesktopRail({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const identity = useIdentity()
  const { session, isTrial } = useAuth()
  const signOut = useSignOut()
  const signOutLabel = isTrial ? 'End trial' : 'Sign out'
  return (
    <aside
      aria-label="Main"
      className={cn(
        'glass glass-edge text-sidebar-foreground ease-out-expo sticky top-3.5 m-3.5 hidden h-[calc(100dvh-1.75rem)] flex-col rounded-[20px] px-2.5 pt-5 pb-3.5 transition-[width] duration-300 lg:flex',
        collapsed ? 'w-[4.75rem]' : 'w-56',
      )}
    >
      <div
        className={cn('flex items-center px-1.5', collapsed ? 'justify-center' : 'justify-between')}
      >
        <Link to="/app" aria-label="NoQueue home" className="rounded-lg">
          <Wordmark compact={collapsed} />
        </Link>
      </div>

      <nav aria-label="Primary" className="mt-7 flex flex-col gap-0.5">
        {primaryNav.map((item) => (
          <RailLink key={item.to} item={item} collapsed={collapsed} />
        ))}
      </nav>

      <nav aria-label="Secondary" className="mt-auto flex flex-col gap-0.5 pt-6">
        {secondaryNav.map((item) => (
          <RailLink key={item.to} item={item} collapsed={collapsed} />
        ))}
        {identity && (
          <NavLink
            to={`/profile/${identity.username}`}
            className={({ isActive }) =>
              cn(
                'hover:bg-foreground/5 mt-2 flex items-center gap-3 rounded-xl p-2 transition-colors',
                isActive && 'bg-foreground/8',
                collapsed && 'justify-center',
              )
            }
          >
            <UserAvatar name={identity.displayName} src={identity.avatarUrl} />
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{identity.displayName}</span>
                <span className="text-muted-foreground block truncate text-xs">
                  @{identity.username}
                </span>
              </span>
            )}
            {collapsed && <span className="sr-only">Your profile</span>}
          </NavLink>
        )}
        {session && (
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className={cn(
              'text-muted-foreground mt-1',
              collapsed ? 'size-9 self-center px-0' : 'justify-start',
            )}
          >
            <LogOut data-icon="inline-start" aria-hidden />
            {collapsed ? <span className="sr-only">{signOutLabel}</span> : signOutLabel}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className={cn(
            'text-muted-foreground mt-2',
            collapsed ? 'size-9 self-center px-0' : 'justify-start',
          )}
        >
          {collapsed ? (
            <>
              <PanelLeftOpen aria-hidden />
              <span className="sr-only">Expand sidebar</span>
            </>
          ) : (
            <>
              <PanelLeftClose data-icon="inline-start" aria-hidden />
              Collapse
            </>
          )}
        </Button>
      </nav>
    </aside>
  )
}

const Waiting = ({ className }: { className?: string }) => (
  <span className={className}>
    <span aria-hidden className="bg-primary block size-2 rounded-full" />
    <span className="sr-only">, someone is waiting for an answer</span>
  </span>
)

function RailLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const waiting = useWaitingRequests() && item.to === '/friends'
  const link = (
    <NavLink
      to={item.to}
      end={item.to === '/app'}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-foreground/8 text-sidebar-primary font-medium'
            : 'text-sidebar-foreground/80 hover:bg-foreground/5 hover:text-sidebar-foreground',
        )
      }
    >
      <item.icon aria-hidden className="size-[1.1875rem] shrink-0" />
      {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
      {waiting && <Waiting className={collapsed ? '-ml-2 self-start pt-2.5' : 'ml-auto'} />}
    </NavLink>
  )

  if (!collapsed) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  )
}
