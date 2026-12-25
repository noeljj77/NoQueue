import { problem } from '@/lib/problem'
import { toast } from 'sonner'
import type { EntryRow } from '@/features/library/entry'
import { useQuickStatus } from '@/features/library/queries'
import { statusMeta } from '@/lib/status'
import { statusSuggestion } from './suggest'

/** Confirms a logged watch, offering a status change as a toast action (never applied silently). */
export function useStatusSuggestion() {
  const quick = useQuickStatus()
  return (
    entry: EntryRow,
    kind: 'movie' | 'series',
    message: string,
    uniqueWatched = 0,
    totalEpisodes: number | null = null,
    /** Offered beside any suggestion, to take the watch back. */
    undo?: () => void,
  ) => {
    const next = statusSuggestion(entry.status, kind, uniqueWatched, totalEpisodes)
    const allDone = kind === 'series' && next === 'completed'
    toast.success(allDone ? 'That’s every episode' : message, {
      description: next
        ? `It’s marked ${statusMeta[entry.status].label}. Change it to ${statusMeta[next].label}?`
        : undefined,
      action: next
        ? {
            label: `Mark ${statusMeta[next].label}`,
            onClick: () =>
              quick.mutate(
                { entry, status: next },
                {
                  onSuccess: () => toast.success(`Marked ${statusMeta[next].label}`),
                  onError: (error) =>
                    toast.error('Couldn’t change the status', { description: problem(error) }),
                },
              ),
          }
        : undefined,
      cancel: undo ? { label: 'Undo', onClick: undo } : undefined,
      duration: next ? 10_000 : undo ? 8000 : 4000,
    })
  }
}
