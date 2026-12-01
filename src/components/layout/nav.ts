import {
  BookMarked,
  ChartColumn,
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

/** Main destinations: desktop rail and mobile bottom bar. */
export const primaryNav: NavItem[] = [
  { to: '/app', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/collections', label: 'Collections', icon: BookMarked },
  { to: '/stats', label: 'Statistics', icon: ChartColumn },
]

/** Secondary destinations: desktop rail foot and the mobile account menu. */
export const secondaryNav: NavItem[] = [
  { to: '/showcase', label: 'Showcase', icon: GalleryVerticalEnd },
  { to: '/friends', label: 'Friends', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/about', label: 'About & credits', icon: Clapperboard },
]
