// Tidies the product names that come back from Open Food Facts.
//
// OFF data is crowd-sourced, so names arrive the way whoever scanned the
// product typed them: pack sizes on the end ("Perform High Protein Chicken
// & Rice 350g"), the brand repeated, SHOUTING CAPITALS, stray punctuation,
// and occasionally a paragraph. A client logging lunch should see roughly
// what's on the supermarket shelf.

// Trailing pack size: "350g", "1.5 kg", "(500ml)", "6 pack", "4 serves".
const PACK_SUFFIX =
  /[\s,.–—-]*\(?\b\d+(?:[.,]\d+)?\s*(?:g|gr|gram(?:s)?|kg|ml|mls|l|lt|litre(?:s)?|oz|pk|pack|piece(?:s)?|serve(?:s)?|sachet(?:s)?)\b\)?[\s.]*$/i

// Trailing multipack: "x4", "4 x 100g", "12pk".
const MULTIPACK = /[\s,.–—-]*\b(?:\d+\s*x\s*\d+(?:[.,]\d+)?\s*\w*|x\s*\d+|\d+\s*pk)\b[\s.]*$/i

const MAX_LENGTH = 70

// OFF prefixes values with a language tag when the contributor didn't pick
// one — "xx:chobani", "en:Greek Yoghurt". Clients should never see it.
const LANG_PREFIX = /\b[a-z]{2}:/g

function toTitleCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    // Small words stay small unless they start the name.
    .replace(/\B\b(And|Or|With|In|Of|The|A)\b/g, (w) => w.toLowerCase())
}

/**
 * Normalises case. ALL CAPS reads as shouting in a list, and all-lowercase
 * ("coles perform") reads as a typo — OFF is full of both.
 */
function fixCase(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, '')
  if (letters.length < 3) return name
  const allCaps = !/[a-z]/.test(letters)
  const allLower = !/[A-Z]/.test(letters)
  return allCaps || allLower ? toTitleCase(name) : name
}

/** Strips pack sizes off the end, which supermarkets list separately. */
export function stripPackSize(name: string): string {
  let out = name
  // Up to three passes: "Chicken & Rice 350g x4" has two suffixes stacked.
  for (let i = 0; i < 3; i++) {
    const next = out.replace(MULTIPACK, '').replace(PACK_SUFFIX, '')
    if (next === out || !next.trim()) break
    out = next
  }
  return out.trim() || name.trim()
}

/** Cuts to a sensible length without slicing a word in half. */
function truncate(name: string, max = MAX_LENGTH): string {
  if (name.length <= max) return name
  const cut = name.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,\-–—]+$/, '') + '…'
}

/**
 * One readable product name from Open Food Facts' raw name and brand.
 *
 * The brand goes on the front the way a shelf label reads ("Coles Perform
 * Chicken & Rice"), and only when the name doesn't already say it.
 */
export function cleanFoodName(rawName: string, rawBrand?: string | null): string {
  const base = fixCase(
    stripPackSize(
      String(rawName ?? '')
        .replace(LANG_PREFIX, '')
        .replace(/\s+/g, ' ')
        .replace(/[•|]+/g, ' ')
        .replace(/\s+([,.;:])/g, '$1')
        .trim(),
    ),
  )
  if (!base) return ''

  // OFF gives brands as a comma-separated list, most specific first.
  const brand = fixCase(
    String(rawBrand ?? '').split(',')[0].replace(LANG_PREFIX, '').replace(/\s+/g, ' ').trim(),
  )

  const baseLower = base.toLowerCase()
  const brandLower = brand.toLowerCase()
  const needsBrand = brand.length > 1 && !baseLower.includes(brandLower)

  const full = needsBrand ? `${brand} ${base}` : base

  // "Coles Coles Perform" happens when the brand is listed twice.
  const deduped = full.replace(/\b(\w[\w'&-]*)(\s+\1\b)+/gi, '$1')

  return truncate(deduped.replace(/\s+/g, ' ').trim())
}
