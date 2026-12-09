import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuth } from '@/features/auth/AuthProvider'
import { useEndTrial } from '@/features/trial/useEndTrial'
import { cn } from '@/lib/utils'

// eslint-disable-next-line react-refresh/only-export-components
export function useSignOut() {
  const { signOut, isTrial } = useAuth()
  const navigate = useNavigate()
  const endTrial = useEndTrial()
  // A trial can't be signed back into, so leaving it ends it.
  if (isTrial) return endTrial.end
  return async () => {
    try {
      await signOut()
      navigate('/', { replace: true })
    } catch (error) {
      toast.error('Couldn’t sign out', {
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string
  src?: string | null
  className?: string
}) {
  const initials = name
    .split(/\s+/)
    // First letter or digit of each word, so "Alex (test)" gives "AT", not "A(".
    .map((part) => Array.from(part).find((char) => /[\p{L}\p{N}]/u.test(char)) ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <Avatar className={cn('[container-type:inline-size]', className ?? 'size-9')}>
      {src && <AvatarImage src={src} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className="bg-secondary text-secondary-foreground text-[clamp(0.75rem,36cqi,2rem)] font-medium">
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}
