import { describe, it, expect } from 'vitest'
import { sustainedHits, lethalHits, twinLinked, hooksForWeapon, anti, devastatingWounds } from '../../src/rules/keywords'
import type { RollContext } from '../../src/engine/modifiers'

const ctx = {} as RollContext

describe('weapon keyword modifiers', () => {
  it('sustained hits adds extra normal hits on a natural 6', () => {
    const h = sustainedHits(1)
    expect(h.onHitRoll!(6, ctx)).toEqual({ extraHits: 1, critAutoWound: false })
    expect(h.onHitRoll!(5, ctx)).toEqual({ extraHits: 0, critAutoWound: false })
  })
  it('lethal hits makes the crit auto-wound on a natural 6', () => {
    const h = lethalHits()
    expect(h.onHitRoll!(6, ctx)).toEqual({ extraHits: 0, critAutoWound: true })
    expect(h.onHitRoll!(4, ctx)).toEqual({ extraHits: 0, critAutoWound: false })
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

describe('anti() / devastatingWounds()', () => {
  const vs = (kw: string[]) => ({ defenderKeywords: kw } as unknown as RollContext)
  it('anti lowers the crit-wound target only vs a matching keyword', () => {
    const h = anti('VEHICLE', 2)
    expect(h.onWoundCritTarget!(6, vs(['vehicle', 'necrons']))).toBe(2) // case-insensitive
    expect(h.onWoundCritTarget!(6, vs(['INFANTRY']))).toBe(6)
  })
  it('devastatingWounds is always true', () => {
    expect(devastatingWounds().devastatingWounds!(vs([]))).toBe(true)
  })
  it('hooksForWeapon wires ANTI and DEVASTATING_WOUNDS', () => {
    const hooks = hooksForWeapon([{ name: 'ANTI', target: 'VEHICLE', value: 2 }, { name: 'DEVASTATING_WOUNDS' }])
    expect(hooks.some((h) => h.onWoundCritTarget)).toBe(true)
    expect(hooks.some((h) => h.devastatingWounds)).toBe(true)
  })
})
