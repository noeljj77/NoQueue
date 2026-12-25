import { problem } from '@/lib/problem'
import {
  Eye,
  Globe,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Share,
  Sun,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useTheme, type ThemePreference } from '@/app/theme'
import { useSignOut } from '@/components/layout/UserMenu'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIsAdmin, useMyProfile, useUpdatePreferences } from '@/features/account/queries'
import { DeleteAccountButton, ExportButton } from '@/features/account/YourData'
import { useAuth } from '@/features/auth/AuthProvider'
import { SignInButton } from '@/features/auth/SignInButton'
import { usePreferences } from '@/features/preferences/usePreferences'
import { PersonRow } from '@/features/social/ProfileActions'
import { useMyBlocks, useUnblock } from '@/features/social/queries'
import type { Visibility } from '@/types/media'

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [preferences, update, { loading }] = usePreferences()
  const { user, isTrial } = useAuth()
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
        {user && isTrial ? (
          <SettingRow
            label="Trial"
            description="Nobody else can see it, and it’s deleted within a day. Ending it deletes everything now."
          >
            <Button variant="outline" onClick={signOut}>
              <LogOut data-icon="inline-start" aria-hidden />
              End trial
            </Button>
          </SettingRow>
        ) : user ? (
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

      {user && <ProfileSettings />}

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

      {!openedFromHomeScreen() && <HomeScreen />}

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

      {user && !isTrial && <BlockedPeople />}
      {user && <YourData trial={isTrial} />}
    </div>
  )
}

function ProfileSettings() {
  const profile = useMyProfile()
  const username = profile.data?.username
  return (
    <SettingsSection title="Profile">
      <SettingRow
        label="Customise your profile"
        description="Username, photo, banner, bio, accent colour, section order and your Top 10."
      >
        <Button asChild variant="outline">
          <Link to="/settings/profile">
            <Pencil data-icon="inline-start" aria-hidden />
            Customise
          </Link>
        </Button>
      </SettingRow>
      <SettingRow
        label="View as others see it"
        description="Preview your profile as a follower or as anyone else signed in."
      >
        <Button asChild variant="outline" disabled={!username}>
          <Link to={username ? `/profile/${username}?as=visitor` : '/settings'}>
            <Eye data-icon="inline-start" aria-hidden />
            Preview
          </Link>
        </Button>
      </SettingRow>
    </SettingsSection>
  )
}

function YourData({ trial }: { trial: boolean }) {
  const profile = useMyProfile()
  const admin = useIsAdmin()
  return (
    <SettingsSection title="Your data">
      <SettingRow label="Download" description="Everything you’ve added, as one file.">
        <ExportButton />
      </SettingRow>
      {!trial && (
        <SettingRow
          label="Delete account"
          description="Removes your profile, library and sign-in for good."
        >
          {profile.data && <DeleteAccountButton username={profile.data.username} />}
        </SettingRow>
      )}
      <SettingRow label="Privacy" description="What’s kept, who sees it, and the terms.">
        <Button asChild variant="outline">
          <Link to="/privacy">Read</Link>
        </Button>
      </SettingRow>
      {admin.data && (
        <SettingRow label="Inbox" description="Reports and errors. Only people who run the site.">
          <Button asChild variant="outline">
            <Link to="/inbox">Open</Link>
          </Button>
        </SettingRow>
      )}
    </SettingsSection>
  )
}

function BlockedPeople() {
  const blocks = useMyBlocks()
  const unblock = useUnblock()
  return (
    <SettingsSection title="Blocked">
      {blocks.isPending ? (
        <p className="text-muted-foreground p-5 text-sm">Loading…</p>
      ) : blocks.isError ? (
        <p className="text-destructive p-5 text-sm">{problem(blocks.error)}</p>
      ) : blocks.data.length === 0 ? (
        <p className="text-muted-foreground p-5 text-sm">
          You haven’t blocked anyone. Blocking is in the menu on a person’s profile.
        </p>
      ) : (
        <ul className="divide-y px-5">
          {blocks.data.map((person) => (
            <PersonRow key={person.id} person={person}>
              <Button
                variant="outline"
                size="sm"
                disabled={unblock.isPending}
                onClick={() =>
                  unblock.mutate(person.id, {
                    onSuccess: () => toast.success(`Unblocked @${person.username}`),
                    onError: (e) => toast.error('Couldn’t unblock', { description: problem(e) }),
                  })
                }
              >
                Unblock
              </Button>
            </PersonRow>
          ))}
        </ul>
      )}
    </SettingsSection>
  )
}

/** True when NoQueue was opened from a phone's home screen rather than a browser tab. */
function openedFromHomeScreen() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

function HomeScreen() {
  return (
    <SettingsSection title="On your phone">
      <div className="space-y-3 p-5 text-sm leading-relaxed">
        <p className="text-[0.9375rem] font-medium">Add NoQueue to your Home Screen</p>
        <ul className="text-muted-foreground space-y-2">
          <li>
            <span className="text-foreground">iPhone:</span> open this site in Safari, tap{' '}
            <Share aria-hidden className="inline size-4 align-[-0.15em]" />
            <span className="sr-only">Share</span>, then{' '}
            <span className="text-foreground">Add to Home Screen</span>.
          </li>
          <li>
            <span className="text-foreground">Android:</span> in Chrome, open the ⋮ menu, then{' '}
            <span className="text-foreground">Add to Home screen</span>.
          </li>
        </ul>
        <p className="text-muted-foreground">
          It opens full screen with its own icon, like an app. Sign in once inside it: a phone keeps
          home-screen apps apart from the browser.
        </p>
      </div>
    </SettingsSection>
  )
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const id = `settings-${title.toLowerCase().replaceAll(' ', '-')}`
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="section-label">
        {title}
      </h2>
      <div className="bg-card divide-border/60 mt-3 divide-y rounded-2xl">{children}</div>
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
