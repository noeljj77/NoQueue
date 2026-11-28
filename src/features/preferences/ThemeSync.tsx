import { useEffect, useRef } from 'react'
import { useTheme } from '@/app/theme'
import { useMyPreferences } from '@/features/account/queries'

/** After sign-in, apply the theme saved to the account once per session. */
export function ThemeSync() {
  const { theme, setTheme } = useTheme()
  const preferences = useMyPreferences()
  const applied = useRef(false)

  useEffect(() => {
    const saved = preferences.data?.theme_mode
    if (applied.current || !saved) return
    applied.current = true
    if (saved !== theme) setTheme(saved)
  }, [preferences.data, theme, setTheme])

  return null
}
