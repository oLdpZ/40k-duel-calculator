import { describe, it, expect } from 'vitest'
import { sustainedHits, lethalHits, twinLinked, hooksForWeapon } from '../../src/rules/keywords'
import type { RollContext } from '../../src/engine/modifiers'

const ctx = {} as RollContext

describe('weapon keyword modifiers', () => {
  it('sustained hits adds hits on a natural 6', () => {
    const h = sustainedHits(1)
    expect(h.onHitRoll!(6, ctx)).toEqual({ hits: 2, autoWound: false })
    expect(h.onHitRoll!(5, ctx)).toEqual({ hits: 1, autoWound: false })
  })
  it('lethal hits auto-wounds on a natural 6', () => {
    const h = lethalHits()
    expect(h.onHitRoll!(6, ctx)).toEqual({ hits: 1, autoWound: true })
    expect(h.onHitRoll!(4, ctx)).toEqual({ hits: 1, autoWound: false })
  })
  it('twin-linked lowers the wound target by 1, floored at 2', () => {
    const h = twinLinked()
    expect(h.onWoundTarget!(4, ctx)).toBe(3)
    expect(h.onWoundTarget!(2, ctx)).toBe(2)
  })
  it('maps a keyword list to hooks', () => {
    const hooks = hooksForWeapon([{ name: 'SUSTAINED_HITS', value: 1 }, { name: 'LETHAL_HITS' }])
    expect(hooks).toHaveLength(2)
  })
})
