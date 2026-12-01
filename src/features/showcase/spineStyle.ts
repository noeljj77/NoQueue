import type { CSSProperties } from 'react'
import type { Spine } from './showcase'

/** Beyond this, lettering with both titles would be too small to read. */
const ROOM = 23

const titleEms = ({ title }: Spine) => title.length * 0.64
const bothEms = (s: Spine) => titleEms(s) + (s.originalTitle ?? '').length * 0.66 + 0.8

/** Both titles only where both fit. */
export const showsBoth = (s: Spine) =>
  s.lettering === 'both' && !!s.originalTitle && bothEms(s) <= ROOM

/** Roughly how long the lettering is, in ems, so it can be sized to fit. */
function emsOf(s: Spine) {
  if (s.lettering === 'original' && s.originalTitle) return s.originalTitle.length * 0.85
  return showsBoth(s) ? bothEms(s) : titleEms(s)
}

export const spineStyle = (spine: Spine) =>
  ({
    '--spine': spine.color,
    '--height': spine.height,
    '--ems': Math.max(1, emsOf(spine)),
  }) as CSSProperties
