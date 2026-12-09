import { describe, it, expect } from 'vitest'
import { calcTDEE, calcMacros } from '@/lib/tdee'

// A real client's shape, so the numbers mean something: 33, female,
// 160cm, 54kg, lightly active.
const SHE = { age: 33, sex: 'female' as const, height: 160, weight: 54, steps: 6000 }
const tdeeFor = (weight: number) =>
  calcTDEE(SHE.age, SHE.sex, SHE.height, weight, [], SHE.steps)

describe('calcMacros BMR floor', () => {
  it('leaves a sensible deficit alone', () => {
    const { tdee, bmr } = tdeeFor(SHE.weight)
    const m = calcMacros(tdee, SHE.weight, 'fat_loss', 20, bmr)
    expect(m.flooredAtBmr).toBe(false)
    expect(m.targetCals).toBeGreaterThan(bmr)
  })

  // A sedentary client is the one the floor is actually for: with few
  // steps and no logged training, TDEE sits only ~1.3× BMR, so the
  // deficit slider — which goes to 30% — can push the target under
  // resting burn without anyone doing anything unusual.
  const sedentary = (weight: number) =>
    calcTDEE(SHE.age, SHE.sex, SHE.height, weight, [], 3000)

  it('refuses to put a target under BMR at a deficit the slider allows', () => {
    const { tdee, bmr } = sedentary(SHE.weight)
    const m = calcMacros(tdee, SHE.weight, 'fat_loss', 30, bmr)
    expect(m.flooredAtBmr).toBe(true)
    expect(m.targetCals).toBe(bmr)
  })

  it('works out carbs from the floored figure, not the raw one', () => {
    const { tdee, bmr } = sedentary(SHE.weight)
    const m = calcMacros(tdee, SHE.weight, 'fat_loss', 30, bmr)
    const fromShownCals = m.proteinG * 4 + m.carbG * 4 + m.fatG * 9
    // Within rounding of the number the client is actually shown.
    expect(Math.abs(fromShownCals - m.targetCals)).toBeLessThanOrEqual(4)
  })

  it('does not floor when no bmr is passed, so coach-side stays unchanged', () => {
    const { tdee } = sedentary(SHE.weight)
    const withFloor = calcMacros(tdee, SHE.weight, 'fat_loss', 30, sedentary(SHE.weight).bmr)
    const without = calcMacros(tdee, SHE.weight, 'fat_loss', 30)
    expect(without.flooredAtBmr).toBe(false)
    expect(without.targetCals).toBeLessThan(withFloor.targetCals)
  })

  it('stops the downward spiral when the calculator is re-run after weight loss', () => {
    // The failure this exists for: lose weight, recalculate, take the
    // same percentage off a now-lower TDEE, repeat. Each round is
    // individually reasonable; the end point is not.
    let weight = SHE.weight
    let floored = false
    let last = Infinity
    for (let round = 0; round < 8; round++) {
      const { tdee, bmr } = sedentary(weight)
      const m = calcMacros(tdee, weight, 'fat_loss', 30, bmr)
      expect(m.targetCals).toBeGreaterThanOrEqual(bmr)
      if (m.flooredAtBmr) floored = true
      last = m.targetCals
      weight -= 3
    }
    expect(floored).toBe(true)
    // Still a real amount of food after eight rounds, not a crumb.
    expect(last).toBeGreaterThan(900)
  })
})
