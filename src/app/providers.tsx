import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { ThemeProvider } from '@/app/theme'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Offline, a save fails and says so. Left waiting, it would go through on reconnecting,
      // whatever had been decided since.
      mutations: { networkMode: 'always' },
      queries: {
        staleTime: 60_000,
        retry: (failureCount, error) =>
          // Don't retry auth/permission errors; retry transient ones twice.
          failureCount < 2 && !/JWT|permission|401|403/i.test(String(error)),
      },
    },
  })
}

/** App-wide providers. */
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <LazyMotion features={domAnimation} strict>
            <MotionConfig reducedMotion="user">
              <TooltipProvider delayDuration={300}>
                {children}
                <Toaster
                  position="bottom-center"
                  mobileOffset={{
                    top: 'calc(env(safe-area-inset-top) + 12px)',
                    bottom: 'var(--toast-bottom, 16px)',
                  }}
                />
              </TooltipProvider>
            </MotionConfig>
          </LazyMotion>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
