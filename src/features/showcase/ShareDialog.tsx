import { problem } from '@/lib/problem'
import { Check, Copy } from 'lucide-react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/responsive-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMakePublic, useMyShowcase, useSetShowcaseLink } from './queries'
import { hiddenFromLink, type ShelfOf } from './showcase'

/** The public link: off until turned on, and plain about what it will and won't show. */
export function ShareDialog({
  username,
  shelves,
  onMadePublic,
  onClose,
}: {
  username: string
  shelves: ShelfOf[]
  onMadePublic: (ids: string[]) => void
  onClose: () => void
}) {
  const id = useId()
  const { isTrial } = useAuth()
  const mine = useMyShowcase()
  const setLink = useSetShowcaseLink()
  const makePublic = useMakePublic()
  const [copied, setCopied] = useState(false)
  const on = setLink.isPending ? setLink.variables : (mine.data?.linkEnabled ?? false)
  const url = `${window.location.origin}/s/${username}`
  const hidden = hiddenFromLink(shelves)
  const finished = shelves.flatMap((s) => s.spines).filter((s) => s.completed !== false)
  const shown = finished.length - hidden.length

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.info('Copy it from the box', { description: url })
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share your showcase</DialogTitle>
          <DialogDescription>
            Anyone with the link can look, without an account. They see your name, your username and
            titles you’ve made Public. Never ratings or notes.
          </DialogDescription>
        </DialogHeader>

        {isTrial && (
          <p className="bg-card rounded-2xl border p-4 text-sm">
            A trial can’t have a public link: nobody else can see it. Here’s what the link would
            show.
          </p>
        )}
        <div
          hidden={isTrial}
          className="bg-card flex items-center justify-between gap-4 rounded-2xl border p-4"
        >
          <Label htmlFor={`${id}-link`} className="text-[0.9375rem] font-medium">
            Public link
          </Label>
          <Switch
            id={`${id}-link`}
            checked={on}
            onCheckedChange={(next) =>
              setLink.mutate(next, {
                onError: (e) =>
                  toast.error('Couldn’t change the link', { description: problem(e) }),
              })
            }
          />
        </div>

        {on && (
          <div className="flex gap-2">
            <Input
              readOnly
              aria-label="Link to your showcase"
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <Button variant="outline" className="h-auto" onClick={() => void copy()}>
              {copied ? (
                <Check data-icon="inline-start" aria-hidden />
              ) : (
                <Copy data-icon="inline-start" aria-hidden />
              )}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        )}

        {finished.length > 0 && hidden.length === 0 && (
          <p className="text-muted-foreground text-sm">
            {finished.length === 1 ? 'Your title shows.' : `All ${finished.length} titles show.`}
          </p>
        )}
        {hidden.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm">
              {shown === 0
                ? 'None of these titles are Public, so the link would show nothing.'
                : `${hidden.length} of ${finished.length} won’t show, because they aren’t Public:`}
            </p>
            <ul className="text-muted-foreground max-h-40 overflow-y-auto text-sm">
              {hidden.map((s) => (
                <li key={s.entry} className="truncate">
                  {s.title}
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              disabled={makePublic.isPending}
              onClick={() => {
                const ids = hidden.map((s) => s.entry)
                makePublic.mutate(ids, {
                  onSuccess: () => {
                    onMadePublic(ids)
                    toast.success(
                      ids.length === 1 ? 'It’s Public now' : `${ids.length} titles are Public now`,
                    )
                  },
                  onError: (e) => toast.error('Couldn’t change those', { description: problem(e) }),
                })
              }}
            >
              {hidden.length === 1 ? 'Make it Public' : `Make these ${hidden.length} Public`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
