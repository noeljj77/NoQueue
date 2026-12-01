/** Spine colours: the strongest colour of a poster, dark enough for cream lettering. */

export type Rgb = [number, number, number]

/** Offered besides the poster's own. All carry cream lettering at 4.5:1 or more. */
export const SWATCHES: { name: string; color: string }[] = [
  { name: 'Wine', color: '#7a1f2b' },
  { name: 'Rust', color: '#96491a' },
  { name: 'Ochre', color: '#79601a' },
  { name: 'Moss', color: '#4b6b35' },
  { name: 'Teal', color: '#1c6a68' },
  { name: 'Blue', color: '#235a8c' },
  { name: 'Violet', color: '#4f3f80' },
  { name: 'Ash', color: '#4c443d' },
]

const CREAM: Rgb = [255, 250, 240]

export const toRgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]
const toHex = (c: Rgb) =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

function luminance(c: Rgb) {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast of the cream lettering on a colour. */
export const contrast = (hex: string) => (luminance(CREAM) + 0.05) / (luminance(toRgb(hex)) + 0.05)

/** The same colour, darkened until the lettering reads. */
export function readable(c: Rgb): string {
  let shade: Rgb = [c[0] * 0.86 + 3, c[1] * 0.86 + 2, c[2] * 0.86 + 1]
  for (let i = 0; i < 80 && contrast(toHex(shade)) < 5; i++)
    shade = shade.map((v) => v * 0.96) as Rgb
  return toHex(shade)
}

/** Around the colour wheel, with greys after everything else. */
export function hueOf(hex: string): number {
  const [r, g, b] = toRgb(hex)
  const max = Math.max(r, g, b)
  const spread = max - Math.min(r, g, b)
  if (max === 0 || spread / max < 0.22) return 400 + max
  const sector =
    max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4
  return sector * 60
}

/** The colour that stands out most in some pixels (RGBA): plenty of it, and saturated. */
export function strongest(pixels: ArrayLike<number>): Rgb {
  const bins = new Map<string, { weight: number; sum: Rgb }>()
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const c: Rgb = [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0]
    const max = Math.max(...c)
    if (max < 36) continue
    const saturation = (max - Math.min(...c)) / max
    const bin = saturation < 0.15 ? 'grey' : String(Math.round(hueOf(toHex(c)) / 20))
    const weight = saturation * saturation + 0.02
    const entry = bins.get(bin) ?? { weight: 0, sum: [0, 0, 0] as Rgb }
    entry.weight += weight
    entry.sum = entry.sum.map((v, n) => v + (c[n] ?? 0) * weight) as Rgb
    bins.set(bin, entry)
  }
  const top = [...bins.values()].sort((a, b) => b.weight - a.weight)[0]
  return top ? (top.sum.map((v) => v / top.weight) as Rgb) : [58, 47, 38]
}

/** A colour for a title without a poster, or one that can't be read. */
export function colorFor(id: string): string {
  let hash = 0
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return SWATCHES[hash % SWATCHES.length]?.color ?? '#4c443d'
}

const WIDTH = 24
const HEIGHT = 36

/** Reads a poster's colour from a small copy. Falls back quietly when it can't. */
export async function posterColor(url: string | null, id: string): Promise<string> {
  if (!url) return colorFor(id)
  try {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    // A small copy of its own, so a cached one loaded without permission isn't reused.
    image.src = url.includes('image.tmdb.org')
      ? url.replace(/\/t\/p\/w\d+\//, '/t/p/w92/')
      : `${url}?color`
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 8000)),
    ])
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const context = canvas.getContext('2d')
    if (!context) return colorFor(id)
    context.drawImage(image, 0, 0, WIDTH, HEIGHT)
    return readable(strongest(context.getImageData(0, 0, WIDTH, HEIGHT).data))
  } catch {
    return colorFor(id)
  }
}
