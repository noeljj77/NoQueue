import { ChevronLeft, Search } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { parentOf, phoneTabs, underYou } from '@/components/layout/nav'
import { useWaitingRequests } from '@/features/social/queries'
import { cn } from '@/lib/utils'

/** The first line of the page's big title, once it has scrolled under the header. */
function useScrolledTitle(header: RefObject<HTMLElement | null>, pathname: string) {
  const [state, setState] = useState<{ path: string; title: string | null }>({
    path: pathname,
    title: null,
  })
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const heading = document.querySelector<HTMLElement>('#main h1')
      const bar = header.current
      if (!heading || !bar) return setState({ path: pathname, title: null })
      const under =
        heading.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom &&
        window.scrollY > 0
      const title = under ? (heading.innerText.split('\n')[0]?.trim() ?? null) : null
      setState((now) =>
        now.path === pathname && now.title === title ? now : { path: pathname, title },
      )
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    // Back and Forward can land part-way down a page.
    frame = requestAnimationFrame(update)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [header, pathname])
  return state.path === pathname ? state.title : null
}

/** Small while reading down the page, full again on the way back up. */
function useMinimised(pathname: string) {
  const still = useReducedMotion()
  const [state, setState] = useState({ path: pathname, small: false })
  useEffect(() => {
    if (still) return
    let last = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      const moved = y - last
      if (y < 48) setState({ path: pathname, small: false })
      else if (Math.abs(moved) > 8) setState({ path: pathname, small: moved > 0 })
      else return
      last = y
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [pathname, still])
  return !still && state.path === pathname && state.small
}

/**
 * Phone header: empty and clear over the page's big title, then frosted with
 * the title in small once that scrolls away. Pages opened on top of another
 * get a round Back button.
 */
export function PhoneHeader() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLDivElement>(null)
  const title = useScrolledTitle(ref, pathname)
  const parent = parentOf(pathname)
  return (
    <div
      ref={ref}
      data-phone-header
      className={cn(
        'pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+var(--pin-top))] z-40 flex h-12 items-center justify-center border-b px-16 transition-[background-color,border-color,backdrop-filter] duration-200 lg:hidden',
        title ? 'glass border-border' : 'border-transparent',
      )}
    >
      {parent && <BackButton parent={parent} />}
      <p
        aria-hidden
        className={cn(
          'truncate text-[0.9375rem] font-semibold transition-opacity duration-200',
          title ? 'opacity-100' : 'opacity-0',
        )}
      >
        {title}
      </p>
    </div>
  )
}

function BackButton({ parent }: { parent: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  // Opened straight from a link or the home screen: there is nothing to go back to.
  const back = () => (location.key.startsWith('default') ? navigate(parent) : navigate(-1))
  return (
    <button
      type="button"
      onClick={back}
      className="glass glass-edge press pointer-events-auto absolute left-[max(0.75rem,env(safe-area-inset-left))] grid size-10 place-items-center rounded-full transition-[scale]"
    >
      <ChevronLeft aria-hidden className="size-5 -translate-x-px" />
      <span className="sr-only">Back</span>
    </button>
  )
}

/** Floating capsule of tabs, with Search as its own round button beside it. */
export function TabBar() {
  const { pathname } = useLocation()
  const small = useMinimised(pathname)
  const waiting = useWaitingRequests()
  return (
    <nav
      id="tab-bar"
      aria-label="Primary"
      data-small={small || undefined}
      className="group/bar ease-out-expo fixed inset-x-[max(0.75rem,env(safe-area-inset-left))] bottom-[calc(var(--tab-bar-gap)-var(--pin-bottom))] z-40 mx-auto flex h-(--tab-bar-height) max-w-md items-end gap-2.5 transition-[height] duration-300 data-small:h-12 lg:hidden"
    >
      <ul className="glass glass-edge grid h-full min-w-0 flex-1 grid-cols-4 rounded-full p-1">
        {phoneTabs.map((item) => {
          const you = item.to === '/you'
          const lit = you && underYou.some((path) => pathname.startsWith(path))
          return (
            <li key={item.to} className="min-w-0">
              <NavLink
                to={item.to}
                end={item.to === '/app'}
                className={({ isActive }) =>
                  cn(
                    'press relative flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] leading-none transition-[color,background-color,scale]',
                    isActive || lit
                      ? 'text-foreground dark:text-primary bg-foreground/[0.07] font-medium'
                      : 'text-muted-foreground',
                  )
                }
              >
                <span className="relative">
                  <item.icon aria-hidden className="size-[1.375rem]" />
                  {you && waiting && (
                    <span
                      aria-hidden
                      className="bg-primary absolute -top-0.5 -right-1 size-2 rounded-full"
                    />
                  )}
                </span>
                <span className="ease-out-expo max-h-4 max-w-full truncate px-1 transition-[max-height,opacity] duration-300 group-data-small/bar:max-h-0 group-data-small/bar:opacity-0 max-[359px]:px-0">
                  {item.label}
                </span>
                {you && waiting && (
                  <span className="sr-only">, someone is waiting for an answer</span>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
      <NavLink
        to="/search"
        className={({ isActive }) =>
          cn(
            'glass glass-edge press grid aspect-square h-full shrink-0 place-items-center rounded-full transition-[color,scale]',
            isActive ? 'text-foreground dark:text-primary' : 'text-foreground/85',
          )
        }
      >
        <Search aria-hidden className="size-[1.375rem]" />
        <span className="sr-only">Search</span>
      </NavLink>
    </nav>
  )
}
