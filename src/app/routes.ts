/**
 * Every route from the build spec (section 5). `auth: true` routes will be
 * wrapped in a protected layout once Supabase auth lands in Milestone 2.
 */
export interface AppRoute {
  path: string
  title: string
  auth: boolean
}

export const appRoutes: readonly AppRoute[] = [
  { path: '/', title: 'Welcome', auth: false },
  { path: '/auth/callback', title: 'Signing you in', auth: false },
  { path: '/about', title: 'About & credits', auth: false },
  { path: '/app', title: 'Home', auth: true },
  { path: '/search', title: 'Search', auth: true },
  { path: '/title/:id', title: 'Title', auth: true },
  { path: '/library', title: 'Library', auth: true },
  { path: '/history', title: 'History', auth: true },
  { path: '/collections', title: 'Collections', auth: true },
  { path: '/friends', title: 'Friends', auth: true },
  { path: '/profile/:username', title: 'Profile', auth: true },
  { path: '/settings', title: 'Settings', auth: true },
]
