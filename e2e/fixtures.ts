import { randomUUID } from 'node:crypto'
import { test as base, expect, type Browser, type Page } from '@playwright/test'
import AxeSource from 'axe-core'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../src/types/database.ts'
import { localStack } from './stack.ts'

type Db = SupabaseClient<Database>

export interface Person {
  id: string
  username: string
  /** The person's own API access, for checking what the database really answers. */
  db: Db
  page: Page
}

const options = { auth: { persistSession: false, autoRefreshToken: false } }

export function serviceDb(): Db {
  const { url, serviceKey } = localStack()
  return createClient<Database>(url, serviceKey, options)
}

interface Account {
  /** What Google would have said about them. */
  google?: Record<string, string>
  /** False for someone on their first visit. */
  setUp?: boolean
}

async function createPerson(
  browser: Browser,
  name: string,
  baseURL: string,
  { google, setUp = true }: Account = {},
) {
  const { url, anonKey } = localStack()
  const admin = serviceDb()
  const username = `${name}${randomUUID().slice(0, 8)}`
  const email = `${username}@e2e.test`
  const password = randomUUID()
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: google ?? { full_name: `${name[0]?.toUpperCase()}${name.slice(1)} Tester` },
  })
  if (created.error) throw created.error
  // As if they had been through the first visit.
  if (setUp) {
    const named = await admin
      .from('profiles')
      .update({
        username,
        display_name: `${name[0]?.toUpperCase()}${name.slice(1)} Tester`,
        is_set_up: true,
      })
      .eq('id', created.data.user.id)
    if (named.error) throw named.error
  }
  const db = createClient<Database>(url, anonKey, options)
  const signedIn = await db.auth.signInWithPassword({ email, password })
  if (signedIn.error) throw signedIn.error

  const context = await browser.newContext({
    baseURL,
    reducedMotion: 'reduce',
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL).origin,
          localStorage: [
            { name: 'sb-127-auth-token', value: JSON.stringify(signedIn.data.session) },
          ],
        },
      ],
    },
  })
  // A blocked script or request would otherwise fail silently.
  const violations: string[] = []
  await context.exposeFunction('reportViolation', (v: string) => violations.push(v))
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      const report = (window as unknown as { reportViolation: (v: string) => void }).reportViolation
      report(`${e.violatedDirective} ${e.blockedURI} on ${location.pathname}`)
    })
  })
  const page = await context.newPage()
  const person: Person = { id: created.data.user.id, username, db, page }
  return {
    person,
    async dispose() {
      await context.close()
      const removed = await admin.auth.admin.deleteUser(person.id)
      // A test may have deleted the account itself.
      if (removed.error && removed.error.status !== 404) throw removed.error
      expect(violations, 'blocked by the security policy').toEqual([])
    },
  }
}

/** `people` makes signed-in accounts on demand and deletes them afterwards. */
export const test = base.extend<{
  person: (name: string) => Promise<Person>
  newcomer: (name: string, google: Record<string, string>, setUp?: boolean) => Promise<Person>
}>({
  person: async ({ browser, baseURL }, use) => {
    const made: Awaited<ReturnType<typeof createPerson>>[] = []
    await use(async (name) => {
      const one = await createPerson(browser, name, baseURL as string)
      made.push(one)
      return one.person
    })
    for (const one of made) await one.dispose()
  },
  newcomer: async ({ browser, baseURL }, use) => {
    const made: Awaited<ReturnType<typeof createPerson>>[] = []
    await use(async (name, google, setUp = false) => {
      const one = await createPerson(browser, name, baseURL as string, { google, setUp })
      made.push(one)
      return one.person
    })
    for (const one of made) await one.dispose()
  },
})

export { expect }

/** A catalogue row straight in the database, for tests that aren't about adding. */
export async function seedTitle(
  fields: Partial<Database['public']['Tables']['media_items']['Insert']> & { title: string },
) {
  const { data, error } = await serviceDb()
    .from('media_items')
    .insert({ kind: 'movie', ...fields })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function removeTitles(ids: string[]) {
  const { error } = await serviceDb().from('media_items').delete().in('id', ids)
  if (error) throw error
}

/** Accessibility problems on the page as it is now (WCAG 2.1 A and AA). */
export async function scan(page: Page) {
  // Judge the page as it settles: some browsers leave a theme change or a fade half drawn.
  const settled = await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; }',
  })
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  await page.evaluate(AxeSource.source)
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: typeof import('axe-core') }).axe
    const result = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      resultTypes: ['violations'],
    })
    return result.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)
  })
  await settled.evaluate((style) => (style as HTMLStyleElement).remove())
  return found
}
