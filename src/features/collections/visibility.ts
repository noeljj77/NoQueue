import { Globe, Lock, Users } from 'lucide-react'
import type { Visibility } from '@/types/media'

export const VISIBILITY_META: Record<Visibility, { label: string; icon: typeof Lock }> = {
  private: { label: 'Private', icon: Lock },
  followers: { label: 'Followers', icon: Users },
  public: { label: 'Public', icon: Globe },
}
