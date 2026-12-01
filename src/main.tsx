import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { AppProviders } from '@/app/providers'
import { watchForErrors } from '@/lib/reportErrors'
import { router } from '@/app/router'
import '@/styles/index.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found in index.html')

watchForErrors()

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)

// Until this arrives (or if it never does) Japanese shows in the system's own face.
import('@/styles/fonts-japanese.css').catch(() => undefined)
