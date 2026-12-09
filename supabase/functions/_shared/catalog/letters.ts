/**
 * Folds Latin letters to their plain forms so "kis uykusu", "Kış Uykusu" and
 * "KIŞ UYKUSU" all read the same. Accents come off by decomposition; letters
 * that don't decompose (Turkish ı, ø, ł, ß…) are mapped by hand. Other scripts
 * keep their marks, so Japanese ガ stays ガ rather than becoming カ.
 */
const PLAIN: Record<string, string> = {
  ı: 'i',
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  ħ: 'h',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  þ: 'th',
}

export function foldLetters(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .toLowerCase()
    .replace(/[ıøłđðħßæœþ]/g, (c) => PLAIN[c] ?? c)
    .normalize('NFC')
}
