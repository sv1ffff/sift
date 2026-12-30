export type TransformId =
  | 'spaces'
  | 'blank'
  | 'invisible'
  | 'tatweel'
  | 'diacritics'
  | 'alef'
  | 'yaa'
  | 'taa'
  | 'digitsLatin'
  | 'digitsArabic'
  | 'punct'
  | 'quotes'
  | 'html'
  | 'dedupe'
  | 'sort'

export type Transform = {
  id: TransformId
  en: string
  ar: string
  apply: (input: string) => string
}

const PUNCT = /[.,;:!?\u060C\u061B\u061F]/

export const TRANSFORMS: Transform[] = [
  {
    id: 'invisible',
    en: 'Remove invisible characters',
    ar: 'شيل الحروف المخفية',
    // U+200C and U+200D are not junk: Persian and Urdu words carry them, and
    // dropping them changes the word ("می‌رود" becomes "میرود").
    apply: (s) =>
      s.replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g, '').replace(/\u00A0/g, ' ')
  },
  {
    id: 'tatweel',
    en: 'Remove tatweel',
    ar: 'شيل التطويل',
    apply: (s) => s.replace(/\u0640/g, '')
  },
  {
    id: 'diacritics',
    en: 'Remove diacritics',
    ar: 'شيل التشكيل',
    apply: (s) => s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
  },
  {
    id: 'alef',
    en: 'Unify alef',
    ar: 'وحّد الهمزات',
    apply: (s) => s.replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
  },
  {
    id: 'yaa',
    en: 'Alef maqsura to yaa',
    ar: 'الألف المقصورة تبقى ياء',
    apply: (s) => s.replace(/\u0649/g, '\u064A')
  },
  {
    id: 'taa',
    en: 'Taa marbuta to haa',
    ar: 'التاء المربوطة تبقى هاء',
    apply: (s) => s.replace(/\u0629/g, '\u0647')
  },
  {
    id: 'digitsLatin',
    en: 'Arabic digits to Latin',
    ar: 'أرقام عربية تبقى لاتينية',
    apply: (s) =>
      s
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  },
  {
    id: 'digitsArabic',
    en: 'Latin digits to Arabic',
    ar: 'أرقام لاتينية تبقى عربية',
    apply: (s) => s.replace(/[0-9]/g, (d) => String.fromCharCode(0x0660 + Number(d)))
  },
  {
    id: 'spaces',
    en: 'Tidy spaces',
    ar: 'نظّم المسافات',
    apply: (s) =>
      s
        .split('\n')
        .map((line) => line.replace(/\t/g, ' ').replace(/ {2,}/g, ' ').trimEnd())
        .join('\n')
        .trim()
  },
  {
    id: 'blank',
    en: 'Collapse blank lines',
    ar: 'اجمع السطور الفاضية',
    apply: (s) => s.replace(/\n{3,}/g, '\n\n')
  },
  {
    id: 'punct',
    en: 'Fix punctuation spacing',
    ar: 'ظبّط مسافات الترقيم',
    apply: (s) =>
      s
        .replace(/[ \t]+([.,;:!?\u060C\u061B\u061F])/g, '$1')
        .replace(
          /([.,;:!?\u060C\u061B\u061F])(?=[^\s\d.,;:!?\u060C\u061B\u061F])/g,
          (mark, _group, offset, whole) => {
            // A dot or a colon between two word characters is a domain, a file
            // name or a time, not the end of a sentence: "example.com" is not
            // "example. com", and "10:30" is not "10: 30".
            const before = whole[offset - 1] ?? ''
            const after = whole[offset + 1] ?? ''
            if ((mark === '.' || mark === ':') && /\w/.test(before) && /\w/.test(after)) return mark
            return mark + ' '
          }
        )
  },
  {
    id: 'quotes',
    en: 'Straighten quotes',
    ar: 'عدّل علامات التنصيص',
    apply: (s) =>
      s.replace(/[\u201C\u201D\u201E\u201F]/g, '"').replace(/[\u2018\u2019\u201A\u201B]/g, "'")
  },
  {
    id: 'html',
    en: 'Strip HTML',
    ar: 'شيل HTML',
    apply: (s) =>
      s
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
  },
  {
    id: 'dedupe',
    en: 'Remove duplicate lines',
    ar: 'شيل السطور المكررة',
    apply: (s) => {
      const seen = new Set<string>()
      return s
        .split('\n')
        .filter((line) => {
          const key = line.trim()
          if (!key) return true
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
        .join('\n')
    }
  },
  {
    id: 'sort',
    en: 'Sort lines',
    ar: 'رتّب السطور',
    apply: (s) =>
      s
        .split('\n')
        .sort((a, b) => a.trim().localeCompare(b.trim(), 'ar'))
        .join('\n')
  }
]

export const TRANSFORM_IDS = TRANSFORMS.map((t) => t.id)

export function runTransforms(input: string, active: TransformId[]) {
  let out = input
  const applied: TransformId[] = []
  for (const transform of TRANSFORMS) {
    if (!active.includes(transform.id)) continue
    const next = transform.apply(out)
    if (next !== out) applied.push(transform.id)
    out = next
  }
  return { output: out, applied }
}

export type Stats = { chars: number; charsNoSpaces: number; words: number; lines: number }

export function stats(text: string): Stats {
  const chars = Array.from(text).length
  const charsNoSpaces = Array.from(text.replace(/\s/g, '')).length
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const lines = text ? text.split('\n').length : 0
  return { chars, charsNoSpaces, words, lines }
}

export function punctuationNote(text: string) {
  return PUNCT.test(text)
}
