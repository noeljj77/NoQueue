import { createBrowserRouter, type RouteObject } from 'react-router'
import { appRoutes } from '@/app/routes'
import { NotFoundPage } from '@/routes/NotFoundPage'
import { PlaceholderPage } from '@/routes/PlaceholderPage'

export const routeObjects: RouteObject[] = [
  ...appRoutes.map((route) => ({
    path: route.path,
    element: <PlaceholderPage title={route.title} />,
  })),
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routeObjects)
