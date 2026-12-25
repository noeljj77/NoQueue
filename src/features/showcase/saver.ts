export type SaveStatus = 'saved' | 'saving' | 'failed'

/**
 * Saves the latest version of something a moment after it last changed, one
 * save at a time, always ending on the newest. A failure waits for `retry`
 * or the next change.
 */
export class Saver<T> {
  private latest: T | undefined
  private dirty = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private readonly save: (value: T) => Promise<void>
  private readonly onStatus: (status: SaveStatus, error?: unknown) => void
  private readonly delay: number

  constructor(
    save: (value: T) => Promise<void>,
    onStatus: (status: SaveStatus, error?: unknown) => void,
    delay: number,
  ) {
    this.save = save
    this.onStatus = onStatus
    this.delay = delay
  }

  /** Whether everything is stored. */
  get settled() {
    return !this.dirty && !this.running
  }

  /** Something changed: save it shortly. */
  change(value: T) {
    this.latest = value
    this.dirty = true
    this.onStatus('saving')
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), this.delay)
  }

  /** Save now whatever hasn't been. Resolves once everything is stored, or has failed. */
  flush(): Promise<void> {
    clearTimeout(this.timer)
    this.running ??= this.drain().finally(() => {
      this.running = null
      if (this.dirty) return this.flush()
    })
    return this.running
  }

  retry() {
    if (this.latest === undefined) return
    this.dirty = true
    this.onStatus('saving')
    void this.flush()
  }

  private async drain() {
    while (this.dirty) {
      this.dirty = false
      try {
        await this.save(this.latest as T)
        // Unless it changed meanwhile, in which case it goes round again.
        if (!this.dirty) this.onStatus('saved')
      } catch (error) {
        if (!this.dirty) this.onStatus('failed', error)
      }
    }
  }
}
