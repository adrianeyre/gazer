/** Letters that Unicode does not treat as a plain letter with an accent. */
const PLAIN_LETTERS: Partial<Record<string, string>> = {
  æ: 'ae',
  ð: 'd',
  đ: 'd',
  ə: 'a',
  ħ: 'h',
  ı: 'i',
  ł: 'l',
  ŋ: 'ng',
  ø: 'o',
  œ: 'oe',
  ß: 'ss',
  þ: 'th',
}

/** Reduces a name to plain lower-case words, so that "Xi’an" and "XIAN" are the same. */
export function normaliseName(name: string): string {
  return name
    .normalize('NFD')
    .toLowerCase()
    .replace(/[æðđəħıłŋøœßþ]/g, (letter) => PLAIN_LETTERS[letter] ?? letter)
    .replace(/[\p{M}'’‘ʻʼʹ`´]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
