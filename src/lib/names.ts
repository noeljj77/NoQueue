/** Characters that turn the text after them around, which can make a page misread. */
const TURNS = /[\u202A-\u202E\u2066-\u2069]/g
/** Something to see: more than spaces, joiners and fillers that draw nothing. */
const VISIBLE = /[^\s\p{Cf}\p{Cc}\p{Mn}\u115F\u1160\u2800\u3164\uFFA0]/u

/** A name as it is stored: trimmed, or empty when nothing in it can be seen. */
export function cleanName(text: string): string {
  const name = text.replace(TURNS, '').trim()
  return VISIBLE.test(name) ? name : ''
}
