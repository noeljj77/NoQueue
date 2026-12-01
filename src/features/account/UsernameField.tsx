import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { requireSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { tidyUsername, usernameProblem } from './username'

interface UsernameFieldProps {
  value: string
  onChange: (value: string) => void
  /** The one they have now: always fine to keep. */
  current: string
  hint?: string
}

/** A username box that says, as it's typed, whether that name is free. */
export function UsernameField({ value, onChange, current, hint }: UsernameFieldProps) {
  const id = useId()
  const handle = tidyUsername(value)
  const asked = useDebouncedValue(handle, 350)
  const problem = usernameProblem(handle)
  const same = handle === current
  const check = useQuery({
    queryKey: ['username-available', asked],
    enabled: !usernameProblem(asked) && asked !== current,
    staleTime: 10_000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('username_available', {
        candidate: asked,
      })
      if (error) throw error
      return data
    },
  })
  const answer = asked === handle ? check.data : undefined

  let message = hint ?? ''
  let tone = 'text-muted-foreground'
  if (problem && handle.length > 0) message = problem
  else if (!same && answer === true) {
    message = `@${handle} is free`
    tone = 'text-status-completed'
  } else if (!same && answer === false) {
    message = `@${handle} is taken`
    tone = 'text-destructive'
  }

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={`${id}-username`}>Username</Label>
      <div className="relative">
        <span
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm"
        >
          @
        </span>
        <Input
          id={`${id}-username`}
          value={value}
          maxLength={24}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="pr-9 pl-7"
          aria-invalid={!same && answer === false ? true : undefined}
          aria-describedby={`${id}-username-hint`}
        />
        {!same && answer === true && (
          <Check
            aria-hidden
            className="text-status-completed pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
          />
        )}
      </div>
      <p id={`${id}-username-hint`} role="status" className={cn('min-h-4 text-xs', tone)}>
        {message}
      </p>
    </div>
  )
}
