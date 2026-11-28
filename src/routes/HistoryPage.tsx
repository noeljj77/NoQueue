import { History } from 'lucide-react'
import { LiveDiary } from '@/features/watch/LiveDiary'
import { isSupabaseConfigured } from '@/lib/config'
import { SectionEmptyPage } from '@/routes/SectionEmptyPage'

export function HistoryPage() {
  if (isSupabaseConfigured) return <LiveDiary />
  return (
    <SectionEmptyPage
      title="Diary"
      icon={History}
      emptyTitle="No watches logged yet"
      description="Every film you finish and every episode you mark appears here, newest first, with rewatches marked."
    />
  )
}
