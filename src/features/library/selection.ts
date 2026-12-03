import { Globe, Lock, Users, type LucideIcon } from 'lucide-react'
import type { Visibility } from '@/types/media'
import type { LibraryEntry } from './queries'

export const VISIBILITY: Record<Visibility, { label: string; icon: LucideIcon }> = {
  private: { label: 'Private', icon: Lock },
  followers: { label: 'Followers', icon: Users },
  public: { label: 'Public', icon: Globe },
}

/** Each entry's visibility before a change, grouped, so the change can be taken back. */
export function groupByVisibility(entries: Pick<LibraryEntry, 'id' | 'visibility'>[]) {
  const groups: Partial<Record<Visibility, string[]>> = {}
  for (const e of entries) (groups[e.visibility] ??= []).push(e.id)
  return groups
}

export function changedMessage(count: number, visibility: Visibility) {
  const label = VISIBILITY[visibility].label
  if (count === 0) return `Already ${label}`
  return `${count === 1 ? '1 title is' : `${count} titles are`} now ${label}`
}
