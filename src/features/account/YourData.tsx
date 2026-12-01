import { useQueryClient } from '@tanstack/react-query'
import { Download, LoaderCircle, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/features/auth/AuthProvider'
import { deleteAccount, exportEverything } from './data'

export function ExportButton() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)

  async function run() {
    if (!user) return
    setBusy(true)
    try {
      const everything = await exportEverything(user.id)
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(everything, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = 'noqueue.json'
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error('Couldn’t prepare your data', {
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="outline" onClick={() => void run()} disabled={busy}>
      {busy ? (
        <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
      ) : (
        <Download data-icon="inline-start" aria-hidden />
      )}
      Download
    </Button>
  )
}

export function DeleteAccountButton({ username }: { username: string }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { signOut } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const id = useId()
  const matches = typed.trim().toLowerCase() === username

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!matches) return setError('That isn’t your username.')
    setBusy(true)
    setError(null)
    try {
      await deleteAccount(typed.trim())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
      return
    }
    // The session is already worthless: clear it here and leave.
    await signOut().catch(() => undefined)
    queryClient.clear()
    navigate('/', { replace: true })
    toast.success('Your account is deleted')
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setTyped('')
          setError(null)
          setOpen(true)
        }}
      >
        <Trash2 data-icon="inline-start" aria-hidden />
        Delete account
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              Your library, collections, showcase, images and everything else you’ve added go for
              good. This can’t be undone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-confirm`}>Type {username} to confirm</Label>
              <Input
                id={`${id}-confirm`}
                value={typed}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
                Keep it
              </Button>
              <Button type="submit" variant="destructive" disabled={!matches || busy}>
                {busy && (
                  <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
                )}
                Delete account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
