import { UserRound } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { useAuth } from '@/features/auth/AuthProvider'
import { ProfileEditor } from '@/features/social/ProfileEditor'

export function ProfileEditorPage() {
  const { configured } = useAuth()
  if (!configured) {
    return (
      <EmptyState icon={UserRound} title="Profiles need an account">
        Sign in to customise your profile.
      </EmptyState>
    )
  }
  return <ProfileEditor />
}
