import type { ComponentType } from 'react'
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  ScrollRestoration,
  type RouteObject,
} from 'react-router'
import { FullScreenLoader, RequireAuth } from '@/features/auth/RequireAuth'
import { RouteError } from '@/routes/RouteError'

/** Loads a page's code when it is first visited; the current page stays up meanwhile. */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] })
}

/** Every route. App routes sit behind <RequireAuth>. */
export const routeObjects: RouteObject[] = [
  {
    // A new page opens at its top; Back and Forward return to where you were.
    element: (
      <>
        <Outlet />
        <ScrollRestoration />
      </>
    ),
    errorElement: <RouteError />,
    HydrateFallback: FullScreenLoader,
    children: [
      { path: '/', lazy: page(() => import('@/routes/LandingPage'), 'LandingRoute') },
      {
        path: '/auth/callback',
        lazy: page(() => import('@/routes/AuthCallbackPage'), 'AuthCallbackPage'),
      },
      { path: '/about', lazy: page(() => import('@/routes/AboutPage'), 'AboutPage') },
      { path: '/privacy', lazy: page(() => import('@/routes/PrivacyPage'), 'PrivacyPage') },
      { path: '/how', lazy: page(() => import('@/routes/HowPage'), 'HowPage') },
      {
        path: '/s/:username',
        lazy: page(() => import('@/routes/SharedShowcasePage'), 'SharedShowcasePage'),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            lazy: page(() => import('@/components/layout/AppShell'), 'AppShell'),
            children: [
              { path: '/app', lazy: page(() => import('@/routes/DashboardPage'), 'DashboardPage') },
              { path: '/search', lazy: page(() => import('@/routes/SearchPage'), 'SearchPage') },
              { path: '/title/:id', lazy: page(() => import('@/routes/TitlePage'), 'TitlePage') },
              { path: '/library', lazy: page(() => import('@/routes/LibraryPage'), 'LibraryPage') },
              {
                path: '/next',
                lazy: page(() => import('@/routes/WatchNextPage'), 'WatchNextPage'),
              },
              // The diary's old address.
              { path: '/history', element: <Navigate to="/library" replace /> },
              { path: '/stats', lazy: page(() => import('@/routes/StatsPage'), 'StatsPage') },
              {
                path: '/collections',
                lazy: page(() => import('@/routes/CollectionsPage'), 'CollectionsPage'),
              },
              {
                path: '/collections/:id',
                lazy: page(() => import('@/routes/CollectionPage'), 'CollectionPage'),
              },
              { path: '/inbox', lazy: page(() => import('@/routes/InboxPage'), 'InboxPage') },
              {
                path: '/showcase',
                lazy: page(() => import('@/routes/ShowcasePage'), 'ShowcasePage'),
              },
              { path: '/you', lazy: page(() => import('@/routes/YouPage'), 'YouPage') },
              { path: '/friends', lazy: page(() => import('@/routes/FriendsPage'), 'FriendsPage') },
              {
                path: '/profile/:username',
                lazy: page(() => import('@/routes/ProfilePage'), 'ProfilePage'),
              },
              {
                path: '/settings',
                lazy: page(() => import('@/routes/SettingsPage'), 'SettingsPage'),
              },
              {
                path: '/settings/profile',
                lazy: page(() => import('@/routes/ProfileEditorPage'), 'ProfileEditorPage'),
              },
            ],
          },
        ],
      },
      { path: '*', lazy: page(() => import('@/routes/NotFoundPage'), 'NotFoundPage') },
    ],
  },
]

// Pages opened by their address all get the key "default", and would open scrolled to where the
// last one was. Each gets its own; the start still says there is nothing in the app to go back to.
const opened = window.history.state as { key?: string } | null
if (!opened?.key) window.history.replaceState({ ...opened, key: `default-${Date.now()}` }, '')

export const router = createBrowserRouter(routeObjects)
