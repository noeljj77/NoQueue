import { Globe, Lock, LogOut, Monitor, Moon, Sun, Users, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTheme, type ThemePreference } from '@/app/theme'
import { useSignOut } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useUpdatePreferences } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { SignInButton } from '@/features/auth/SignInButton'
import { usePreferences } from '@/features/preferences/usePreferences'
import type { Visibility } from '@/types/media'

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [preferences, update, { loading }] = usePreferences()
  const { user } = useAuth()
  const signOut = useSignOut()
  const updatePrefs = useUpdatePreferences()

  function changeTheme(value: ThemePreference) {
    setTheme(value)
    if (user) updatePrefs.mutate({ theme_mode: value })
  }

  return (
    <div className="max-w-3xl space-y-12">
      <header>
        <h1 className="font-display text-4xl sm:text-5xl">Settings</h1>
        <p className="text-muted-foreground mt-2 text-sm" aria-live="polite">
          {user
            ? loading
              ? 'Loading your settings…'
              : 'Saved to your account.'
            : 'Saved on this device until you sign in.'}
        </p>
      </header>

      <SettingsSection title="Account">
        {user ? (
          <SettingRow label="Signed in" description={user.email ?? 'Google account'}>
            <Button variant="outline" onClick={signOut}>
              <LogOut data-icon="inline-start" aria-hidden />
              Sign out
            </Button>
          </SettingRow>
        ) : (
          <SettingRow
            label="Google account"
            description="Sign in to keep your library in sync across devices."
          >
            <SignInButton label="Sign in" size="default" variant="outline" />
          </SettingRow>
        )}
      </SettingsSection>

      <SettingsSection title="Appearance">
        <SettingRow label="Theme" description="Tungsten is the dark default; Daylight is lighter.">
          <Segmented
            label="Theme"
            value={theme}
            onChange={(value) => changeTheme(value as ThemePreference)}
            options={[
              { value: 'dark', label: 'Tungsten', icon: Moon },
              { value: 'light', label: 'Daylight', icon: Sun },
              { value: 'system', label: 'System', icon: Monitor },
            ]}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Ratings">
        <SettingRow
          label="Use ratings"
          description="Rate titles out of 10. Turning this off hides ratings everywhere for you; your existing ratings are kept."
          htmlFor="ratings-enabled"
        >
          <Switch
            id="ratings-enabled"
            checked={preferences.ratingsEnabled}
            onCheckedChange={(checked) => update({ ratingsEnabled: checked })}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Privacy">
        <SettingRow
          label="Profile"
          description="A public profile can be found and followed. Your library entries keep their own settings."
        >
          <Segmented
            label="Profile visibility"
            value={preferences.profileVisibility}
            onChange={(value) => update({ profileVisibility: value as 'private' | 'public' })}
            options={[
              { value: 'private', label: 'Private', icon: Lock },
              { value: 'public', label: 'Public', icon: Globe },
            ]}
          />
        </SettingRow>
        <SettingRow
          label="New entries"
          description="Who can see a title when you first add it. You can change it per entry."
        >
          <Segmented
            label="Default entry visibility"
            value={preferences.defaultEntryVisibility}
            onChange={(value) => update({ defaultEntryVisibility: value as Visibility })}
            options={[
              { value: 'private', label: 'Private', icon: Lock },
              { value: 'followers', label: 'Followers', icon: Users },
              { value: 'public', label: 'Public', icon: Globe },
            ]}
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const id = `settings-${title.toLowerCase()}`
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-display text-2xl">
        {title}
      </h2>
      <div className="bg-card mt-4 divide-y rounded-2xl border">{children}</div>
    </section>
  )
}

function SettingRow({
  label,
  description,
  htmlFor,
  children,
}: {
  label: string
  description: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        {htmlFor ? (
          <Label htmlFor={htmlFor} className="text-[0.9375rem] font-medium">
            {label}
          </Label>
        ) : (
          <p className="text-[0.9375rem] font-medium">{label}</p>
        )}
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Segmented({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; icon: LucideIcon }[]
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(next) => next && onChange(next)}
      className="bg-secondary flex-wrap rounded-xl p-1"
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="data-[state=on]:bg-background data-[state=on]:text-foreground h-9 gap-1.5 rounded-lg px-3 text-sm data-[state=on]:shadow-sm"
        >
          <option.icon aria-hidden className="size-4" />
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
