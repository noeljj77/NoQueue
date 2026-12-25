import { problem } from '@/lib/problem'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { useIsAdmin } from '@/features/account/queries'
import { NotFoundPage } from '@/routes/NotFoundPage'
import { requireSupabase } from '@/lib/supabase'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

interface Inbox {
  people: number
  reports: {
    id: string
    content_type: string
    reason: string
    status: 'open' | 'reviewed' | 'dismissed'
    reporter: string
    reported: string
  }[]
  errors: { message: string; page: string; version: string; times: number }[]
}

/** For whoever runs the site: what people reported, and what broke. The database decides who may look. */
export function InboxPage() {
  const admin = useIsAdmin()
  if (admin.isPending) return <ShelfLoader />
  if (!admin.data) return <NotFoundPage />
  return <AdminInbox />
}

function AdminInbox() {
  const queryClient = useQueryClient()
  const inbox = useQuery({
    queryKey: ['admin', 'inbox'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_admin_inbox')
      if (error) throw error
      return data as unknown as Inbox
    },
  })
  const close = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'reviewed' | 'dismissed' }) => {
      const { error } = await requireSupabase().rpc('set_report_status', {
        report: id,
        new_status: status,
      })
      if (error) throw error
    },
    onError: (e) => toast.error('Couldn’t save that', { description: problem(e) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin', 'inbox'] }),
  })

  if (inbox.isPending) return <ShelfLoader label="Opening the inbox…" />
  if (inbox.isError)
    return <ErrorState message={inbox.error.message} onRetry={() => void inbox.refetch()} />
  const { reports, errors, people } = inbox.data
  const open = reports.filter((r) => r.status === 'open')

  return (
    <div className="max-w-3xl space-y-12">
      <header>
        <h1 className="font-display text-4xl sm:text-5xl">Inbox</h1>
        <p className="text-muted-foreground mt-2 text-sm tabular-nums">
          {people} {people === 1 ? 'account' : 'accounts'}
        </p>
      </header>

      <section aria-labelledby="inbox-reports">
        <h2 id="inbox-reports" className="section-label">
          Reports
        </h2>
        {open.length === 0 ? (
          <p className="text-muted-foreground mt-3">Nothing waiting.</p>
        ) : (
          <ul className="bg-card divide-border/60 mt-3 divide-y rounded-2xl">
            {open.map((r) => (
              <li key={r.id} className="space-y-3 p-5">
                <p className="text-sm">
                  <Link to={`/profile/${r.reported}`} className="font-medium underline">
                    @{r.reported}
                  </Link>{' '}
                  <span className="text-muted-foreground">
                    ({r.content_type}), reported by @{r.reporter}
                  </span>
                </p>
                <p className="[overflow-wrap:anywhere] whitespace-pre-line">{r.reason}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => close.mutate({ id: r.id, status: 'reviewed' })}
                  >
                    Dealt with
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => close.mutate({ id: r.id, status: 'dismissed' })}
                  >
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="inbox-errors">
        <h2 id="inbox-errors" className="section-label">
          Errors
        </h2>
        {errors.length === 0 ? (
          <p className="text-muted-foreground mt-3">Nothing has broken in the last month.</p>
        ) : (
          <ul className="bg-card divide-border/60 mt-3 divide-y rounded-2xl">
            {errors.map((e) => (
              <li key={`${e.message}${e.page}${e.version}`} className="p-5">
                <p className="[overflow-wrap:anywhere]">{e.message}</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  {e.page}, version {e.version}, {e.times} {e.times === 1 ? 'time' : 'times'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
