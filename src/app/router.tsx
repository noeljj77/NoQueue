import { BookMarked, History, Users } from 'lucide-react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RedirectIfSignedIn } from '@/features/auth/RedirectIfSignedIn'
import { AboutPage } from '@/routes/AboutPage'
import { AuthCallbackPage } from '@/routes/AuthCallbackPage'
import { DashboardPage } from '@/routes/DashboardPage'
import { LandingPage } from '@/routes/LandingPage'
import { LibraryPage } from '@/routes/LibraryPage'
import { NotFoundPage } from '@/routes/NotFoundPage'
import { ProfilePage } from '@/routes/ProfilePage'
import { SearchPage } from '@/routes/SearchPage'
import { SectionEmptyPage } from '@/routes/SectionEmptyPage'
import { SettingsPage } from '@/routes/SettingsPage'
import { TitlePage } from '@/routes/TitlePage'

/** Every route from the build spec (§5). App routes sit behind <RequireAuth>. */
export const routeObjects: RouteObject[] = [
  {
    path: '/',
    element: (
      <RedirectIfSignedIn>
        <LandingPage />
      </RedirectIfSignedIn>
    ),
  },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/about', element: <AboutPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/app', element: <DashboardPage /> },
          { path: '/search', element: <SearchPage /> },
          { path: '/title/:id', element: <TitlePage /> },
          { path: '/library', element: <LibraryPage /> },
          {
            path: '/history',
            element: (
              <SectionEmptyPage
                title="Diary"
                icon={History}
                emptyTitle="No watches logged yet"
                description="Every film you finish and every episode you mark appears here, newest first, with rewatches marked."
              />
            ),
          },
          {
            path: '/collections',
            element: (
              <SectionEmptyPage
                title="Collections"
                icon={BookMarked}
                emptyTitle="No collections yet"
                description="Group titles your way — “Comfort anime”, “Malayalam classics”, “Holiday watchlist” — and choose who can see each one."
              />
            ),
          },
          {
            path: '/friends',
            element: (
              <SectionEmptyPage
                title="Friends"
                icon={Users}
                emptyTitle="You’re not following anyone yet"
                description="Find friends by username, follow public profiles, and ask to follow private ones."
              />
            ),
          },
          { path: '/profile/:username', element: <ProfilePage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routeObjects)
