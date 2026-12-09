import {
  BookMarked,
  ChartColumn,
  CircleUserRound,
  Clapperboard,
  GalleryVerticalEnd,
  Home,
  Library,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** Main destinations on a laptop: the rail. */
export const primaryNav: NavItem[] = [
  { to: '/app', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/collections', label: 'Collections', icon: BookMarked },
  { to: '/stats', label: 'Statistics', icon: ChartColumn },
]

/** Secondary destinations: the rail's foot on a laptop. */
export const secondaryNav: NavItem[] = [
  { to: '/showcase', label: 'Showcase', icon: GalleryVerticalEnd },
  { to: '/friends', label: 'Friends', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/about', label: 'About & credits', icon: Clapperboard },
]

/** The tab bar on a phone. Search has its own button beside it. */
export const phoneTabs: NavItem[] = [
  { to: '/app', label: 'Home', icon: Home },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/collections', label: 'Collections', icon: BookMarked },
  { to: '/you', label: 'You', icon: CircleUserRound },
]

/** What the You page opens, in the order it lists them. */
export const youNav: NavItem[][] = [
  [
    { to: '/stats', label: 'Statistics', icon: ChartColumn },
    { to: '/friends', label: 'Friends', icon: Users },
    { to: '/showcase', label: 'Showcase', icon: GalleryVerticalEnd },
  ],
  [
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/about', label: 'About & credits', icon: Clapperboard },
  ],
]

/** Pages reached from You: the You tab stays lit on them. */
export const underYou = ['/you', '/stats', '/friends', '/showcase', '/settings', '/inbox']

/**
 * Pages a phone opens on top of another, with where Back goes when there is
 * no earlier page (a home-screen app has no browser Back).
 */
const parents: [RegExp, string][] = [
  [/^\/title\//, '/app'],
  [/^\/next$/, '/app'],
  [/^\/collections\/[^/]+/, '/collections'],
  [/^\/profile\//, '/app'],
  [/^\/settings\/.+/, '/settings'],
  [/^\/(stats|friends|showcase|settings|inbox)$/, '/you'],
]

export function parentOf(pathname: string): string | null {
  return parents.find(([pattern]) => pattern.test(pathname))?.[1] ?? null
}
