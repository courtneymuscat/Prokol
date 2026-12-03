import { describe, it, expect } from 'vitest'
import { cleanFoodName, stripPackSize } from '@/lib/foodName'
import { retailerBonus, rankFood } from '@/lib/foodSearchRank'

describe('stripPackSize', () => {
  it('removes a trailing pack weight', () => {
    expect(stripPackSize('Perform High Protein Chicken & Rice 350g')).toBe('Perform High Protein Chicken & Rice')
    expect(stripPackSize('Greek Yoghurt 1kg')).toBe('Greek Yoghurt')
    expect(stripPackSize('Coconut Water 500ml')).toBe('Coconut Water')
  })

  it('removes bracketed and multipack sizes, including stacked ones', () => {
    expect(stripPackSize('Tuna In Springwater (95g)')).toBe('Tuna In Springwater')
    expect(stripPackSize('Greek Yoghurt 4 x 170g')).toBe('Greek Yoghurt')
    expect(stripPackSize('Protein Bar 60g x12')).toBe('Protein Bar')
  })

  it('leaves names that only look like a size alone', () => {
    // The weight is the product, not packaging.
    expect(stripPackSize('Burgen Soy & Linseed')).toBe('Burgen Soy & Linseed')
    expect(stripPackSize('500g')).toBe('500g')
  })
})

describe('cleanFoodName', () => {
  it('puts the brand on the front, shelf-label style', () => {
    expect(cleanFoodName('Perform High Protein Chicken & Rice 350g', 'Coles'))
      .toBe('Coles Perform High Protein Chicken & Rice')
  })

  it('does not repeat a brand the name already carries', () => {
    expect(cleanFoodName('Burgen Soy & Linseed Bread', 'Burgen')).toBe('Burgen Soy & Linseed Bread')
    expect(cleanFoodName('Coles Coles Perform Chicken', 'Coles')).toBe('Coles Perform Chicken')
  })

  it('calms down shouting', () => {
    expect(cleanFoodName('GREEK STYLE NATURAL YOGHURT', 'JALNA')).toBe('Jalna Greek Style Natural Yoghurt')
  })

  it('collapses whitespace and tidies punctuation', () => {
    expect(cleanFoodName('Chicken   Breast ,  Skinless', null)).toBe('Chicken Breast, Skinless')
  })

  it('truncates a runaway name on a word boundary', () => {
    const long = 'Organic Free Range Grass Fed Australian Chicken Breast Fillet Skinless Boneless Premium Selection'
    const out = cleanFoodName(long, null)
    expect(out.length).toBeLessThanOrEqual(71)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })

  it('returns empty for an empty name rather than a bare brand', () => {
    expect(cleanFoodName('', 'Coles')).toBe('')
    expect(cleanFoodName('   ', null)).toBe('')
  })

  it('uses only the first brand when OFF lists several', () => {
    expect(cleanFoodName('Baked Beans', 'Heinz, H.J. Heinz Company, Kraft Heinz')).toBe('Heinz Baked Beans')
  })
})

describe('retailerBonus', () => {
  it('favours supermarket own-brands most', () => {
    expect(retailerBonus('Coles Perform Chicken & Rice')).toBe(14)
    expect(retailerBonus('Woolworths Free Range Eggs')).toBe(14)
    expect(retailerBonus('Aldi Baker’s Life Wholemeal')).toBe(14)
  })

  it('favours familiar brands a little', () => {
    expect(retailerBonus('Burgen Soy & Linseed')).toBe(10)
    expect(retailerBonus('Chobani Greek Yoghurt')).toBe(10)
  })

  it('ignores everything else', () => {
    expect(retailerBonus('Chicken breast lean flesh raw')).toBe(0)
  })
})

describe('rankFood with brands', () => {
  const rank = (name: string, q: string) => rankFood(name, q, q.toLowerCase().split(/\s+/))

  it('puts the branded product first when the brand is searched', () => {
    const q = 'burgen super seed'
    expect(rank('Burgen Super Seed Bread', q)).toBeGreaterThan(rank('Seeded bread, multigrain, super', q))
  })

  it('still puts raw and lean first for a generic ingredient search', () => {
    // The brand nudge must not outrank the preparation preference, or
    // "chicken breast" starts returning crumbed supermarket products.
    const q = 'chicken breast'
    expect(rank('Chicken breast lean flesh raw', q))
      .toBeGreaterThan(rank('Coles Chicken Breast Crumbed', q))
  })

  it('breaks a tie between two branded matches in the shopper’s favour', () => {
    const q = 'greek yoghurt'
    expect(rank('Woolworths Greek Yoghurt', q)).toBeGreaterThan(rank('Olympus Greek Yoghurt', q))
  })
})
