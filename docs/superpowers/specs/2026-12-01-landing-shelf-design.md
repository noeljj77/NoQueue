# Landing page: the shelf

Status: waiting for the owner's approval. Mockup: `ideas/shelf.html` (throwaway, not committed).

## Why

NoQueue is on the owner's resume, so anyone with the link must be able to understand it in seconds and
use it. Many people won't sign in just to look, so the landing page is a working piece of the product.
The current page is "not clean": a sales page that explains instead of showing.

**It has failed if** it looks like a template or a streaming service, explains before it shows, or asks
for an account before giving anything.

## The page

One screen, always dark, Tungsten colours, Dela and Zen Kaku.

```
NoQueue                                         GitHub    Sign in
 ▌▌ ▌▌▌ ┌────────┐ ▌▌▌ ▌▌ ▌▌▌▌ ▌▌ ▌▌▌
 ▌▌▌▌▌▌ │ poster │ ▌▌▌▌▌▌ ▌▌▌▌▌▌▌▌▌▌     24 titles, each spine in its
 ▌▌▌▌▌▌ │[Seen it]│ ▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌     poster's colour and own script
─────────────────────────────────────────────────────────────────
Everything you’ve watched,
on one shelf.
All  Malayalam  Tamil  Hindi  Japanese  English    [Continue with Google]
```

- **Open a spine:** hover, focus or tap. Its poster slides out with a "Seen it" button.
- **Seen it:** the spine keeps an amber light. The button becomes "Keep my 3 with Google".
- **Languages:** choosing one stands its titles up and lays the others down.
- **Arrival:** the spines rise once, about a second, then nothing moves unless touched.
- **Phone:** the shelf is swiped sideways, starting on an open poster; the words and button stay below.
- **Below it:** one line, "Private by default", the TMDB notice and About.

## Keeping what they picked

Picks are remembered in the browser. After signing in they are added to the library as Completed and
private, with one message: "3 titles added". Anything already in the library is left alone. Picks that
fail to save are kept and offered again. For a series, "Seen it" means every aired episode, as "All of
it" does in the add dialog.

## Accessibility and safety

Arrow keys move along the shelf, with one tab stop. Screen readers get a plain list with "seen" stated.
Reduced motion removes every slide. A poster that fails to load leaves its spine and title. No new
network permissions: the security policy already allows the posters. Signed-out visitors can't read
anyone's data; the titles are a fixed list in the code.

## Approaches

1. **The shelf** (chosen by the owner): shows a varied library at a glance and can be used at once.
2. The question: one huge title at a time. More dramatic, closer to a streaming service.
3. Lights on: a wall of titles. Most artistic, slowest to understand, poor contrast.

## My calls

- The mockup's 25 titles minus one for an even shelf; Korean stays under All only.
- The four old sections go, with their code, except sample data the developer preview uses.
- "Try it first" and "How it's built" appear only once they exist; until then GitHub is the link.
- Built on branch `landing/shelf`, tested, shown to the owner, merged only on a yes.

## Not in this piece (next, in this order)

1. Safe for strangers: privacy page, account deletion, a search limit per person, staying awake.
2. "Try it first": a temporary account without Google.
3. "How it's built".

## Done means

Unit and browser tests for open, seen, languages, keyboard, and picks arriving after sign-in (including
already-owned and failed ones); the accessibility scan; 360px, 768px, 1280px and 1920px, and short
windows; every script unclipped; no overflow.
