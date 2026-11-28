---
version: 1
slug: 'src-components-layout-appshell-tsx'
primary_target: 'src/components/layout/AppShell.tsx'
related_targets: ['src/routes']
---

# App shell and working screens

Scope: the signed-in app (/app, /search, /library, /history, /collections, /friends, /profile, /settings). Visitor mode: Operate.
Audience and job: the owner and friends logging what they watched, often on a phone in a dim room at night; browsing and curating at a laptop.
Owner wants to avoid: busy/dense screens, a generic dashboard look, anything resembling Netflix or Letterboxd.

## Direction contract

THESIS: A film diary lit by a single tungsten lamp: the interface is warm darkness and the posters are the only saturated colour. Refuses the streaming-app default of edge-to-edge carousels of glowing tiles and the admin-dashboard default of stat cards and tables.

OWN-WORLD: Warm ink ground (brown-black, never blue-black), raised surfaces a step warmer, amber filament for actions, selection and progress, marquee red only for favourites. Serif display (Gloock) for titles, warm grotesk (Schibsted Grotesk) for UI. Hairline borders, 12px radii, posters at 2:3 with a soft directional shadow.

STORY: The user sees what they are in the middle of, logs the next episode in one tap, finds a title fast, and recognises their library as a personal record rather than a feed.

FIRST VIEWPORT: Desktop: left rail (wordmark, five destinations, profile at foot) plus a top search field. Main column opens with a short greeting and the Continue Watching row: large posters with season/episode and an amber progress filament, a one-tap "next episode" action on each. Mobile: bottom nav with five destinations, search in the header.

FORM: Signature move "credit pair": every title is set as a film-credit pair, the display-serif title over its original-script title (മലയാളം, தமிழ், हिन्दी, 日本語) in small UI type, treating every language as an equal. Second carrier: tungsten light, the active or hovered item lit by a warm falloff from above. seed: open — not rolled. the owner pinned the visual world by choosing "A: Tungsten" ("Projector-light feel: near-black ink backgrounds, a warm amber accent for actions, a soft red for favourites. A serif display font for big titles, like film credits, and a clean sans font for the controls."). The first-surface composition was not pinned by the owner and no concept-seed roll ran; it is the builder's call, disclosed to the owner. Landing (Persuade) composition, also the builder's call: the watch diary set as film end credits, then two working demos.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
