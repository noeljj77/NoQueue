const USERNAME = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/

/** Usernames are shown with an @, so they are often typed or pasted with one. */
export const tidyUsername = (text: string) => text.trim().replace(/^@+/, '').toLowerCase()

/** False for text no username contains, which isn't worth asking the database about. */
export const canBeUsername = (text: string) => /^[a-z0-9._]+$/.test(text)

/** What's wrong with a username before asking whether it's free, or null. */
export function usernameProblem(handle: string): string | null {
  if (handle.length < 3) return 'At least 3 characters.'
  if (handle.length > 24) return 'At most 24 characters.'
  if (!/^[a-z0-9._]+$/.test(handle)) return 'Letters, digits, dots and underscores only.'
  if (!USERNAME.test(handle)) return 'Start and end with a letter or digit.'
  return null
}

/** A starting point from a first name, never from an email address. */
export function suggestUsername(name: string): string {
  const first = name
    .normalize('NFKD')
    .toLowerCase()
    .split(/\s+/)[0]
    ?.replace(/[^a-z0-9]/g, '')
    .slice(0, 16)
  return first && first.length >= 3 ? first : ''
}
