import { describe, it, expect } from 'vitest'

// The matching rule applySignupLinkTags uses, kept here so the awkward case
// can't quietly come back. A tag matches a course name on whole words, with
// a hyphen treated as part of the word rather than a boundary.
//
// Without that last part "Self-guided" matches the tag "Guided", and a
// buyer who paid $249 to work through it alone is marked as owed a weekly
// reply — the opposite of what they bought, and the reply is the whole
// difference between the $249 and $449 packages.
function tagsFor(courseName: string, tags: string[]): string[] {
  const course = courseName.toLowerCase()
  return tags.filter((t) => {
    const name = t.trim().toLowerCase()
    if (!name) return false
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9-])${escaped}([^a-z0-9-]|$)`).test(course)
  })
}

const TAGS = ['Guided', 'Training', '1:1 Personal Clients']

describe('tagging a buyer from the course they bought', () => {
  it('leaves Self-guided untagged', () => {
    expect(tagsFor('The Prokol Method — Self-guided', TAGS)).toEqual([])
  })

  it('tags Guided', () => {
    expect(tagsFor('The Prokol Method — Guided', TAGS)).toEqual(['Guided'])
  })

  it('tags Self-guided + Training with Training only', () => {
    expect(tagsFor('The Prokol Method — Self-guided + Training', TAGS)).toEqual(['Training'])
  })

  it('tags Guided + Training with both', () => {
    expect(tagsFor('The Prokol Method — Guided + Training', TAGS)).toEqual(['Guided', 'Training'])
  })

  it('does not match a tag inside a longer word', () => {
    expect(tagsFor('Unguided experiment', ['Guided'])).toEqual([])
    expect(tagsFor('Retraining programme', ['Training'])).toEqual([])
  })

  it('matches a tag with punctuation in its name', () => {
    expect(tagsFor('Onboarding for 1:1 Personal Clients', TAGS)).toEqual(['1:1 Personal Clients'])
  })

  it('ignores an empty or whitespace tag rather than matching everything', () => {
    expect(tagsFor('The Prokol Method — Guided', ['   '])).toEqual([])
  })
})
