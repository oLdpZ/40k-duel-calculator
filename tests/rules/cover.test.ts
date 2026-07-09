import { describe, it, expect } from 'vitest'
import { benefitOfCover } from '../../src/rules/cover'
import type { RollContext } from '../../src/engine/modifiers'

describe('benefitOfCover (11e: -1 to hit / worsen BS by 1)', () => {
  const ctx = {} as RollContext
  it('worsens the hit target by 1 via onHitTarget', () => {
    const h = benefitOfCover()
    expect(h.onHitTarget!(3, ctx)).toBe(4)
  })
  it('exposes no save modifier (cover is no longer a save bonus in 11e)', () => {
    const h = benefitOfCover()
    expect(h.onSaveTarget).toBeUndefined()
  })
})
