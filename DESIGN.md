---
name: NoQueue
description: A personal film, series and anime diary lit by a single tungsten lamp.
colors:
  ink: 'oklch(0.155 0.01 60)'
  ink-rail: 'oklch(0.13 0.009 58)'
  ink-raised: 'oklch(0.192 0.012 60)'
  ink-popover: 'oklch(0.212 0.013 60)'
  ink-muted: 'oklch(0.232 0.012 60)'
  ink-secondary: 'oklch(0.245 0.014 60)'
  ink-accent: 'oklch(0.26 0.016 62)'
  parchment: 'oklch(0.94 0.012 80)'
  parchment-muted: 'oklch(0.73 0.02 75)'
  hairline: 'oklch(0.94 0.02 80 / 9%)'
  hairline-input: 'oklch(0.94 0.02 80 / 14%)'
  filament-amber: 'oklch(0.8 0.145 72)'
  filament-ink: 'oklch(0.2 0.035 58)'
  lamp-glow: 'oklch(0.8 0.145 72 / 0.16)'
  marquee-red: 'oklch(0.7 0.17 18)'
  destructive: 'oklch(0.68 0.18 25)'
  status-planned: 'oklch(0.76 0.06 240)'
  status-watching: 'oklch(0.8 0.145 72)'
  status-completed: 'oklch(0.77 0.11 150)'
  status-on-hold: 'oklch(0.8 0.09 95)'
  status-dropped: 'oklch(0.66 0.05 30)'
  daylight-paper: 'oklch(0.972 0.008 80)'
  daylight-card: 'oklch(0.99 0.005 80)'
  daylight-rail: 'oklch(0.948 0.011 78)'
  daylight-ink: 'oklch(0.22 0.016 55)'
  daylight-ink-muted: 'oklch(0.47 0.022 60)'
  daylight-amber: 'oklch(0.79 0.15 72)'
  daylight-amber-deep: 'oklch(0.6 0.15 65)'
  daylight-marquee-red: 'oklch(0.56 0.19 20)'
typography:
  display:
    fontFamily: 'Dela Gothic One, Nirmala UI, Noto Sans Malayalam, Noto Sans Tamil, Noto Sans Devanagari, Yu Gothic UI, Hiragino Sans, Noto Sans JP, system-ui, sans-serif'
    fontSize: 'clamp(2.1rem, min(4.7vw, 8.4vh), 4.75rem)'
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: 'normal'
  headline:
    fontFamily: 'Dela Gothic One, system-ui, sans-serif'
    fontSize: '3rem'
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 'normal'
  title:
    fontFamily: 'Dela Gothic One, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 'normal'
  credit-title:
    fontFamily: 'Dela Gothic One, system-ui, sans-serif'
    fontSize: '0.9375rem'
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: 'normal'
  body:
    fontFamily: 'Zen Kaku Gothic New, Nirmala UI, Noto Sans Malayalam, Noto Sans Tamil, Noto Sans Devanagari, Yu Gothic UI, Hiragino Sans, Noto Sans JP, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  ui:
    fontFamily: 'Zen Kaku Gothic New, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 500
    lineHeight: 1.43
  label:
    fontFamily: 'Zen Kaku Gothic New, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
rounded:
  sm: '6px'
  md: '9px'
  lg: '12px'
  xl: '16px'
  2xl: '20px'
  full: '9999px'
spacing:
  gutter-mobile: '16px'
  gutter-tablet: '24px'
  gutter-desktop: '40px'
  card-inset: '14px'
  grid-column-gap: '20px'
  grid-row-gap: '32px'
  section-mobile: '36px'
  section-desktop: '56px'
  content-max: '72rem'
components:
  button-primary:
    backgroundColor: '{colors.filament-amber}'
    textColor: '{colors.filament-ink}'
    typography: '{typography.ui}'
    rounded: '{rounded.lg}'
    padding: '0 16px'
    height: '40px'
  button-primary-lg:
    backgroundColor: '{colors.filament-amber}'
    textColor: '{colors.filament-ink}'
    rounded: '{rounded.lg}'
    padding: '0 20px'
    height: '44px'
  button-secondary:
    backgroundColor: '{colors.ink-secondary}'
    textColor: '{colors.parchment}'
    typography: '{typography.ui}'
    rounded: '{rounded.lg}'
    padding: '0 12px'
    height: '36px'
  button-outline:
    backgroundColor: '{colors.hairline}'
    textColor: '{colors.parchment}'
    typography: '{typography.ui}'
    rounded: '{rounded.lg}'
    padding: '0 16px'
    height: '40px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.parchment}'
    rounded: '{rounded.lg}'
    padding: '0 16px'
    height: '40px'
  button-ghost-hover:
    backgroundColor: '{colors.ink-muted}'
  search-field:
    backgroundColor: '{colors.ink-raised}'
    textColor: '{colors.parchment}'
    typography: '{typography.ui}'
    rounded: '{rounded.xl}'
    padding: '0 48px 0 40px'
    height: '44px'
  rail-link:
    backgroundColor: 'transparent'
    textColor: '{colors.parchment}'
    rounded: '{rounded.xl}'
    padding: '0 12px'
    height: '44px'
  rail-link-active:
    backgroundColor: '{colors.ink-accent}'
    textColor: '{colors.filament-amber}'
  continue-card:
    backgroundColor: '{colors.ink-raised}'
    rounded: '{rounded.2xl}'
    padding: '{spacing.card-inset}'
  poster:
    backgroundColor: '{colors.ink-muted}'
    rounded: '{rounded.lg}'
  progress-filament:
    backgroundColor: '{colors.filament-amber}'
    rounded: '{rounded.full}'
    height: '4px'
  genre-chip:
    backgroundColor: 'transparent'
    textColor: '{colors.parchment-muted}'
    rounded: '{rounded.full}'
    padding: '4px 12px'
  dialog:
    backgroundColor: '{colors.ink-popover}'
    textColor: '{colors.parchment}'
    rounded: '{rounded.2xl}'
    padding: '24px'
---

# Design System: NoQueue

## Overview

**Creative North Star: "The Tungsten Lamp"**

NoQueue is a film diary read by the light of a single tungsten bulb. The interface is warm darkness, a brown-black ink that never drifts toward blue, and the posters are the only saturated colour in the room. Everything the interface itself adds is either ink, parchment-coloured text, or the amber of the filament. Light is used as a material: the active or hovered item is lit by a warm falloff from above (the lamp), and that light is the system's second signature after the typography.

Typography carries the identity. Every title is set as a film-credit pair: the title in Dela Gothic One, heavy Japanese poster lettering, over its original-script title (Malayalam, Tamil, Devanagari, Japanese) in small grotesk type. Every language is treated as an equal; the original script is never a footnote or a tooltip. The UI voice is Zen Kaku Gothic New, plain and light, so controls stay quiet beside it.

Density is calm. Screens show a short greeting or a page title, then a few whole groups of posters or rows with generous gaps. It refuses the streaming-app default of edge-to-edge glowing carousels and the admin-dashboard default of stat cards and tables; counts appear as a single line of prose with tabular numerals. Tungsten (dark) is the default; Daylight is an opt-in light preference with the same roles on warm paper.

**Key Characteristics:**

- Warm brown-black ink ground, surfaces stepped a little warmer and lighter as they rise.
- One amber accent (the filament) for actions, selection, focus and progress.
- Marquee red appears only on favourites.
- Dela credit-pair titles over original-script titles in grotesk.
- The lamp: a radial amber falloff from above marks the lit (active or hovered) item.
- Posters at 2:3 with a soft, directional, warm-black shadow; a typeset fallback when the image is missing.
- Hairline borders, 12px base radius, generous whitespace.

## Colors

A near-monochrome warm-ink palette with one amber filament and one marquee red, leaving saturation to the posters.

### Primary

- **Filament Amber** (`filament-amber`): the only interface accent. Primary buttons, the active navigation item's text, focus rings, the caret, text selection (at 35% alpha), the progress filament, watched-episode cells, and the empty-state icon well (at 12% alpha). In Daylight it becomes `daylight-amber` for fills and `daylight-amber-deep` for rings and rail selection, so it holds contrast on paper.
- **Filament Ink** (`filament-ink`): text set on amber fills. Never use parchment on amber.
- **Lamp Glow** (`lamp-glow`): amber at 16% alpha, used only inside the lamp gradient (`radial-gradient(120% 70% at 50% -10%, lamp-glow, transparent 70%)`). Larger page-level pools on the landing page use the same amber at 14–20% alpha.

### Secondary

- **Marquee Red** (`marquee-red`; Daylight `daylight-marquee-red`): the favourite heart, always filled, always paired with a screen-reader "Favourite" label. It has no other job.

### Status tones

Five muted tones, each paired with an icon and a label (see Status Badge): **Planned** cool slate blue (`status-planned`), **Watching** filament amber (`status-watching`), **Completed** soft sage (`status-completed`), **On hold** dry straw (`status-on-hold`), **Dropped** faded brick (`status-dropped`). Daylight darkens each to about L 0.5–0.58 at the same hues.

### Neutral

- **Ink** (`ink`): the page ground.
- **Rail Ink** (`ink-rail`): the desktop navigation rail, one step darker than the page so the rail recedes.
- **Raised Ink** (`ink-raised`): cards (Continue Watching) and the search field at 70% alpha.
- **Popover Ink** (`ink-popover`): dialogs, drawers, menus.
- **Muted Ink** (`ink-muted`): poster placeholders and ghost-button hover.
- **Secondary Ink** (`ink-secondary`): secondary buttons, segmented-control wells, small pills.
- **Accent Ink** (`ink-accent`): row hover (at 60% alpha) and the active rail item.
- **Parchment** (`parchment`): primary text.
- **Muted Parchment** (`parchment-muted`): metadata lines, original-script titles, captions, placeholders.
- **Hairline** (`hairline`, `hairline-input`): every border and divider; parchment at 9% and 14% alpha. Borders are never opaque greys.
- **Daylight** (`daylight-paper`, `daylight-card`, `daylight-rail`, `daylight-ink`, `daylight-ink-muted`): the same roles on warm paper, with hairlines as ink at 12% / 18% alpha.

### Named Rules

**The One Filament Rule.** Amber means "you can act here", "this is selected" or "this is how far you are". It is never decoration, never a heading colour, never a background wash outside the lamp.

**The Marquee Rule.** Red is for favourites only. Errors use the separate destructive tone; nothing else borrows the heart's red.

**The Warm Ink Rule.** Every neutral sits at hue 55–80 in OKLCH with low chroma. A cool or pure-grey neutral is off-palette.

## Typography

**Display Font:** Dela Gothic One 400, kana and kanji included, `font-size-adjust: 0.47` because it is so wide (fallbacks: Nirmala UI and Noto Sans Malayalam / Tamil / Devanagari, Yu Gothic UI, Hiragino Sans, Noto Sans JP, system-ui)
**Body Font:** Zen Kaku Gothic New 400, 500 and 700, kana and kanji included (fallbacks: Nirmala UI and Noto Sans Malayalam / Tamil / Devanagari, Yu Gothic UI, Hiragino Sans, Noto Sans JP, system-ui, sans-serif)

**Character:** Japanese poster lettering against a plain, light gothic. Dela names things (titles, pages, sections); Zen Kaku does everything else. Both draw Japanese themselves; Malayalam, Tamil and Devanagari come from the system faces in the stack. Japanese faces load after the page (`fonts-japanese.css`); until then the system's show.

### Hierarchy

- **Display** (Dela 400, `clamp(2.1rem, min(4.7vw, 8.4vh), 4.75rem)`, line-height 1.06): the landing-page headline only.
- **Headline** (Dela 400, 2.25rem rising to 3rem at sm, about 1.25): page titles (Library, Search, Settings, and the Home greeting when nothing is being watched; above the Now Watching band the greeting steps down to Title size, 1.375rem on phones, so the title being watched stays the largest thing on the page). Title detail pages use the credit pair at `xl`: 2.25rem / 3rem / 3.75rem, line-height 1.05.
- **Title** (Dela 400, 1.5rem): section headings ("Continue watching", rails, dialog and drawer titles, empty-state titles).
- **Credit Title** (Dela 400, 0.9375rem, snug): titles on poster cards and rows; `md` is 1.125rem on Continue Watching cards.
- **Body** (Zen Kaku 400, 1rem, 1.5): prose; overviews at 1.125rem, relaxed leading, max 65ch.
- **UI** (Zen Kaku 500, 0.875rem): buttons, inputs, tabs; rail links at 0.9375rem.
- **Label** (Zen Kaku 500, 0.75rem): status badges, metadata lines (joined with " · "), counts. A fact line that can wrap (page sub-lines, title facts) uses the `Facts` component: each fact stays whole and the line breaks only between facts, never mid-phrase. Numbers are always `tabular-nums` (Zen Kaku has no tabular figures, so for now they stay proportional). Mobile nav labels drop to 0.6875rem.

### Named Rules

**The Credit Pair Rule.** Every title is set as a pair: display title, then the original-script title beneath in grotesk at the next size down in muted parchment, tagged with its `lang`. The second line appears only when the original differs from the title. Both lines truncate together on cards.

**The Dela Names, Zen Works Rule.** Dela is for names and headings only, always weight 400. Never set buttons, labels, metadata or body text in it, and never bold it.

## Layout

Signed-in screens use a two-column shell at `lg` (1024px) and up: a sticky left rail (240px, collapsible to 76px with tooltips) and a main column. A sticky top bar (72px, translucent ink with backdrop blur) holds the global search field, capped at 36rem. Below `lg` the rail becomes a sticky 64px header (wordmark, search icon, account menu) and a fixed five-item bottom navigation bar that respects the safe-area inset.

Content sits in a centred column capped at 72rem (`content-max`) with side gutters of 16px, 24px at sm and 40px at lg, top padding 24/40px, and bottom padding 112px on mobile to clear the bottom bar. Sections are separated by 36px on mobile and 56px from sm up; headings sit 20px above their content.

Poster grids use 20px column gaps and 32px row gaps: 2 columns on mobile, 3 at sm, then 4–6 depending on the screen. The dashboard shows whole cards only: the number of cards follows the width and extra items are hidden, so nothing is clipped mid-card. Horizontal poster rails (the `rail` utility: grid auto-flow column, native touch scroll, mandatory snap, overscroll contained, focusable with an accessible name) are used on profile pages, with item width `clamp(8.5rem, 28vw, 10.5rem)` and a 20px gap. Home opens on the Now Watching band (see Components). Lists (library list view, popular, diary) are full-width rows divided by hairlines.

Breakpoints are Tailwind defaults: 640 / 768 / 1024 / 1280px.

## Elevation & Depth

Depth is mostly tonal: the page is ink, cards and fields are a step lighter, popovers a step lighter again, and the rail a step darker. Shadows are reserved for physical objects, posters and floating panels, and are always warm black (`oklch(0.05 0.02 50 / α)`) with a negative spread so they fall below the object like light from above. Light, not shadow, marks state: the lamp gradient lights the active rail item, the active mobile nav item, the hovered poster card and empty states.

### Shadow Vocabulary

- **Poster** (`box-shadow: 0 10px 24px -12px oklch(0.05 0.02 50 / 0.7), 0 2px 6px -2px oklch(0.05 0.02 50 / 0.5)`): every poster at rest, except thumbnails inside rows (which are flat).
- **Poster lift** (`box-shadow: 0 22px 40px -18px oklch(0.05 0.02 50 / 0.8), 0 4px 10px -4px oklch(0.05 0.02 50 / 0.5)`): a hovered or focused poster card, combined with a 4px rise.
- **Filament glow** (`box-shadow: 0 6px 16px -8px oklch(from var(--primary) l c h / 0.6)`): primary buttons only.
- **Floating panel** (`box-shadow: 0 30px 60px -20px oklch(0.05 0.02 50 / 0.7)`): dialogs.

### Named Rules

**The Light From Above Rule.** State is shown by light falling on the item (the lamp), not by lifting UI chrome. Only posters physically rise.

## Shapes

Gently rounded throughout from a 12px base (`--radius: 0.75rem`). Buttons, inputs and posters use 12px; navigation items, rows, the search field and toggle wells use 16px; cards, the backdrop hero, dialogs and empty states use 20px; pills (genres, sample-data notes, season tags, favourite badges, the filament) are fully round. Small buttons cap at 9–12px. Borders are 1px hairlines; dashed hairlines mark empty or sample states (empty states, unwatched episode cells, sample-data notes). Posters are always 2:3 with `overflow: hidden`. The wordmark is a single-stroke N in a 9px-radius ink tile lit from above.

## Components

### Buttons

Quiet, solid and tactile; one amber button per group at most.

- **Shape:** gently rounded (12px), 40px tall by default (36px small, 44px large), UI type at 500.
- **Primary:** filament amber fill with filament-ink text and the filament glow; hover mixes 12% white into the amber. Used for the main action ("Find a title", "Continue with Google").
- **Secondary:** secondary-ink fill, parchment text; hover mixes 5% parchment in. Used for repeated in-card actions such as "Next episode".
- **Outline:** hairline-input border over a 30% input-tint fill; hover deepens to 50%.
- **Ghost:** transparent; hover fills muted ink. Icon buttons are 40px square.
- **Focus / Active:** 3px ring in amber at 50%; pressing shifts the button down 1px; disabled at 50% opacity.

### Chips

- **Genre chip:** full-round hairline outline, muted-parchment text, 4px by 12px.
- **Read-as chip:** on a described search ("korean thriller"), each understood part is a genre-sized chip on the card fill with a small ×; it takes that part out of the search. A plain "Search the words instead" link follows, never more.
- **Sample-data note:** full-round dashed hairline with a flask icon, 12px label; it marks development sample data and must stay visible wherever samples are shown.

### Cards / Containers

- **Poster card:** no container. A 2:3 poster (12px radius, poster shadow), then a credit-pair title, a metadata line, an optional status badge and an optional filament. The whole card is a single link (stretched pseudo-element). On hover or focus the poster rises 4px over 300ms with ease-out-expo, takes the lift shadow, and the lamp fades in over it. A favourite shows a 28px round badge with a filled red heart, top right.
- **Now Watching band:** the top of Home, on a band in the colour of the title in view (the band eases between colours). One title at a time: lifted poster, credit pair, position line and one amber "Mark episode N watched". The rest wait on a shelf to its right at 5.25rem, fading as they go back; on phones they are small posters beside the position dots, and a swipe steps on. Stepping on, the next poster glides off the shelf into place (560ms, ease-out-expo), the one left goes to the back, and it loops. The band holds the size of its largest title so it never jumps. Capped at 8 titles; more links to the library.
- **Media row:** 48px poster thumbnail (6–9px radius, no shadow), credit pair at `sm`, metadata, status badge and rating on the right; hover and focus-within tint with accent ink at 60%, 16px radius.
- **Backdrop hero:** 20px radius, full bleed on mobile; the image (or a seeded warm ground `oklch(0.24 0.04 hue)`) sits under an amber corner glow and a gradient that fades to the page ink, guaranteeing text contrast.
- **Empty state:** dashed hairline box, 20px radius, lit by the lamp; a 48px round amber icon well (amber at 12%), a Title heading, muted body at max 28rem, and one real action.

### Inputs / Fields

- **Global search:** 44px tall, 16px radius, hairline-input border over raised ink at 70%, a search icon inset 14px on the left and a `/` key hint on the right (sm and up). The `/` key focuses it from anywhere.
- **Focus:** border turns amber and a 3px amber ring at 25% appears.
- **Base input:** 12px radius, hairline-input border, transparent fill (30% input tint in Tungsten), the same focus ring at 50%; invalid uses the destructive tone.

### Navigation

- **Desktop rail:** rail ink, hairline right border, wordmark at the head, five primary destinations (Home, Search, Library, Diary, Collections), and at the foot Friends, Settings, About and the profile chip. Links are 44px tall, 16px radius, 0.9375rem; at rest parchment at 80%, hover accent ink at 70%; active is amber text at 500 on accent ink, lit by the lamp. The width animates over 300ms with ease-out-expo.
- **Mobile bottom bar:** ink at 92% with backdrop blur and a hairline top border; five 64px cells with a 20px icon over a 0.6875rem label; active is amber text lit by the lamp, inactive muted parchment.
- **Skip link:** an amber pill that slides into view on focus.

### Status Badge

Icon, label and tone together, never colour alone: Planned (dashed circle), Watching (play circle), Completed (check circle), On hold (pause circle), Dropped (x circle). 14px icon, 6px gap, 0.75rem at 500 in the status tone.

### Progress Filament

A 4px full-round track of parchment at 10% with an amber fill that animates its width over 500ms with ease-out-expo. Above it (unless `bare`): the position ("S1 · E18") in parchment at 500 and the count ("17 of 28 episodes") in muted parchment, both tabular. With an unknown total (an ongoing series) it shows the count ("11 episodes watched") and an empty track, never an invented percentage. It carries `role="progressbar"` with the count as its name.

### Poster with typeset fallback

A stable 2:3 box (no layout shift), pulsing muted ink while loading and a 500ms fade-in when the image arrives. When the image is missing or fails, a typeset fallback is drawn on a ground seeded from the title (`oklch(0.3 0.055 hue)`), lit by an amber falloff from the top and darkened toward the foot. It prints the title once: the credit pair, bottom-left, sized by container width (the original script appears at 7.5rem wide and up). Where the title is already printed beside the poster (cards, rows), or the poster is narrower than 6rem, it shows only one large faint initial instead.

### Showcase

Up to four named shelves of spines on the same shelf line. Spines are 44px wide, lettered in Dela with the
original title after it where both fit, never below 11px. "Face out" turns a 2:3 poster forward. Colours are
the poster's own or one of eight, all carrying cream lettering at 4.5:1 or more. A chosen spine has a 3px amber
edge and a floating bar of controls; a carried one tilts 3 degrees. Public links are always dark.

### Shelf (landing)

Titles as spines on one shelf, each in its poster's colour darkened until cream lettering reads (4.5:1 or
more), set vertically in Dela with the original title after it. Opening one slides out the whole 2:3 poster
above a "Seen it?" button; a marked spine keeps a small amber light. The shelf can stand one language up and lay the rest down, but the landing page doesn't offer it. The spines rise once on arrival; after that only touching it moves anything.
The page is always dark.

### Dialogs and Drawers

Popover ink, 20px radius, a hairline ring at 10% parchment, floating-panel shadow, 24px padding, Title-size Dela heading. The overlay is warm black `oklch(0.08 0.01 50 / 0.62)` with a 2px backdrop blur. They open with a 150ms fade and a zoom from 95%. The footer sits on muted ink at 40% with a hairline top border. Drawers (mobile) use the same type with a 100px grab handle.

### Motion

One easing for everything that moves: ease-out-expo `cubic-bezier(0.16, 1, 0.3, 1)`. Route changes fade from 35% opacity and rise 6px over 450ms; card lifts and lamp fades take 300ms; image fades and filament fills take 500ms; dialogs take 150ms. `prefers-reduced-motion` collapses every animation and transition to near zero and stops the credits roll.

## Do's and Don'ts

### Do:

- **Do** convey status with icon + label + tone together; a coloured dot or tint on its own never stands for a status.
- **Do** keep amber for actions, selection, focus and progress only: one primary amber button per group, with secondary or outline for the rest.
- **Do** set every title as a credit pair, with the original-script line tagged by its `lang` attribute.
- **Do** light the active or hovered item with the lamp gradient rather than a heavier fill or border.
- **Do** show whole cards on the dashboard: let the column count and the number of visible items follow the width.
- **Do** pass `fallbackTitle={false}` to a poster wherever its title is already printed beside it, so a fallback poster prints the title once.
- **Do** use tabular numerals for every count, rating, episode number and date.
- **Do** keep borders as parchment- (or ink-) alpha hairlines and neutrals warm (hue 55–80).
- **Do** mark development sample data with the dashed sample-data note.
- **Do** give touch targets at least 44px on mobile (nav cells 64px, rail links 44px, inline links `min-h-11`).

### Don't:

- **Don't** use marquee red for anything except favourites; errors use the destructive tone.
- **Don't** use amber as decoration, a heading colour or a background wash outside the lamp.
- **Don't** put free-scrolling carousels on the dashboard or let any row clip a card mid-poster; rails belong on profile-style browsing and must snap to whole items. The Now Watching band is the one stepped exception: one whole title at a time.
- **Don't** print a title twice: no titled fallback poster next to a printed credit pair.
- **Don't** use blue-black or pure-grey neutrals, or opaque grey borders.
- **Don't** set the UI, buttons or metadata in Dela, and don't bold Dela.
- **Don't** build stat-card grids or dashboard tables; counts are one line of prose.
- **Don't** add uppercase tracked eyebrows above headings.
- **Don't** imitate Netflix, Letterboxd or MyAnimeList: no edge-to-edge glowing tile walls.
- **Don't** invent a percentage for a series with an unknown episode total; show the count.
