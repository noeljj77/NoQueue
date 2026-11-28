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
import { HistoryPage } from '@/routes/HistoryPage'
import { CollectionPage } from '@/routes/CollectionPage'
import { CollectionsPage } from '@/routes/CollectionsPage'
import { FriendsPage } from '@/routes/FriendsPage'
import { ProfileEditorPage } from '@/routes/ProfileEditorPage'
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
          { path: '/history', element: <HistoryPage /> },
          { path: '/collections', element: <CollectionsPage /> },
          { path: '/collections/:id', element: <CollectionPage /> },
          { path: '/friends', element: <FriendsPage /> },
          { path: '/profile/:username', element: <ProfilePage /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '/settings/profile', element: <ProfileEditorPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routeObjects)
