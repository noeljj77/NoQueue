# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The owner and a small circle of friends (initially 3–5), with open registration so more people can
sign up. They watch films, TV, web series and anime — initially English, Malayalam, Tamil, Hindi and
Japanese anime, but any language the catalogue returns. Their job: keep one reliable record of what
they have watched, are watching and plan to watch, and see what friends choose to share.

Typical scene: on the sofa or in bed right after an episode or film, on a phone, logging it in a few
taps; or at a laptop, browsing a catalogue, curating collections and a profile.

## Product Purpose

NoQueue is a personal entertainment tracker and discovery catalogue. A user's library is the source
of truth: external catalogues supply metadata; NoQueue stores each user's progress, watch events,
rewatches, optional ratings, reviews, favourites, collections and privacy choices.

Success: logging a watch takes a few interactions, episode progress is exact (rewatches never inflate
unique counts), and the profile feels like a curated entertainment identity the user is proud to share.

## Positioning

One library that treats Malayalam, Tamil and Hindi cinema, English film/TV and anime as equals, with
episode-exact tracking and privacy decided per entry and per collection — a public profile never makes
a private entry public. It is a catalogue and a library, never a streaming site.

## Operating Context

- Google sign-in (Supabase Auth). Private by default.
- Catalogue: TMDB (movies/TV), Tenrai (optional, beta anime supplement), manual add when a title is
  missing. Coverage is never claimed to be complete.
- Social: follow public profiles, request to follow private ones, block and report.
- Landing page at `/` is for anyone who might sign up: it must explain what NoQueue is and lead to
  "Continue with Google".

## Capabilities and Constraints

- Statuses: Planned, Watching, Completed, On Hold, Dropped.
- Ratings: optional whole numbers 1–10, blank = unrated; each user can switch ratings off without
  losing data.
- Visibility per library entry and collection: Private (default), Followers, Public (= any signed-in
  user).
- Anime is a category that overlaps movie and series formats, not a separate format.
- First release excludes recommendations, "what should I watch tonight", imports and notifications.
- Must not host, embed or link to streams. TMDB attribution is required.

## Brand Commitments

- Name: NoQueue.
- Visual direction chosen by the owner: "Tungsten" (recorded in the design direction, not here).
- Must not imitate Netflix, Letterboxd, MyAnimeList or any other product's look.

## Evidence on Hand

No testimonials, user counts, press or real user data exist. Never invent them. Catalogue imagery
comes from TMDB/Tenrai at runtime; development fixtures must be clearly labelled as samples.

## Product Principles

1. The user's library is the source of truth; providers are replaceable.
2. Private by default; sharing is a per-item decision.
3. Logging is low-friction: add a title, change status or mark an episode in a few taps.
4. Posters and titles carry the colour; the interface stays calm and uncrowded.
5. Never claim the catalogue contains everything; always offer manual add.

## Accessibility & Inclusion

Full keyboard navigation, visible focus, labelled icon buttons, modal focus trap and restore, AA
contrast, reduced-motion support, never colour alone for meaning, comfortable touch targets on mobile.
Non-Latin titles (Malayalam, Tamil, Devanagari, Japanese) must render correctly.

## What it is for (owner, 2026-11-30)

Two jobs: knowing whether you've watched something instead of guessing, and showing friends how varied
your library is. It shows what and how much is completed, never when: no diary, dates or activity feed.
Keep screens minimal.

## Open to anyone (owner, 2026-12-01)

NoQueue is public and on the owner's resume: anyone, recruiters included, can open it, try it and make an
account. The landing page lets them use it before signing in.
