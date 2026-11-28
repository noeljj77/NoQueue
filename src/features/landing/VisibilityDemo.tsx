import { Globe, Lock, Users, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { sampleMedia } from '@/dev/fixtures'
import type { Visibility } from '@/types/media'

const options: Record<Visibility, { label: string; icon: LucideIcon; who: string }> = {
  private: { label: 'Private', icon: Lock, who: 'Only you can see this entry.' },
  followers: {
    label: 'Followers',
    icon: Users,
    who: 'Only people you’ve approved as followers can see it.',
  },
  public: { label: 'Public', icon: Globe, who: 'Anyone signed in to NoQueue can see it.' },
}

/** Interactive sample: per-entry visibility, private by default. */
export function VisibilityDemo() {
  const [visibility, setVisibility] = useState<Visibility>('private')
  const current = options[visibility]
  const media = sampleMedia.manjummel

  return (
    <div className="bg-card rounded-2xl border p-5 shadow-[0_24px_48px_-28px_oklch(0.05_0.02_50/0.8)] sm:p-6">
      <div className="grid grid-cols-[4.5rem_1fr] items-center gap-4">
        <Poster media={media} />
        <div className="min-w-0">
          <TitlePair media={media} size="md" as="p" />
          <p className="text-muted-foreground mt-1 text-sm">Completed · rated 9/10</p>
        </div>
      </div>

      <div className="mt-6">
        <p id="visibility-label" className="text-sm font-medium">
          Who can see this entry
        </p>
        <ToggleGroup
          type="single"
          aria-labelledby="visibility-label"
          value={visibility}
          onValueChange={(value) => value && setVisibility(value as Visibility)}
          className="bg-secondary mt-2.5 grid w-full grid-cols-3 rounded-xl p-1"
        >
          {(Object.keys(options) as Visibility[]).map((key) => {
            const option = options[key]
            return (
              <ToggleGroupItem
                key={key}
                value={key}
                className="data-[state=on]:bg-background data-[state=on]:text-foreground h-10 gap-1.5 rounded-lg text-sm data-[state=on]:shadow-sm"
              >
                <option.icon aria-hidden className="size-4" />
                {option.label}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
        <p
          className="text-muted-foreground mt-3 flex items-center gap-2 text-sm"
          aria-live="polite"
        >
          <current.icon aria-hidden className="text-primary size-4 shrink-0" />
          {current.who}
        </p>
      </div>
      <p className="text-muted-foreground mt-4 text-xs">
        Sample — new entries always start private.
      </p>
    </div>
  )
}
