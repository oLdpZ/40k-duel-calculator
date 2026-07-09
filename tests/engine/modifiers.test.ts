import { describe, it, expect } from 'vitest'
import { buildBundle, ModifierHooks, RollContext } from '../../src/engine/modifiers'

const ctx = {} as RollContext

describe('buildBundle', () => {
  it('defaults to 1 normal hit, no auto-wound, pass-through targets', () => {
    const b = buildBundle([])
    expect(b.hitRoll(5, ctx)).toEqual({ normalHits: 1, autoWoundHits: 0 })
    expect(b.woundTarget(4, ctx)).toBe(4)
    expect(b.saveTarget(3, ctx)).toBe(3)
  })
  it('adds extra normal hits from a sustained-style hook on a 6', () => {
    const sustain: ModifierHooks = {
      onHitRoll: (n) => (n === 6 ? { extraHits: 1, critAutoWound: false } : { extraHits: 0, critAutoWound: false }),
    }
    const b = buildBundle([sustain])
    expect(b.hitRoll(6, ctx)).toEqual({ normalHits: 2, autoWoundHits: 0 })
    expect(b.hitRoll(4, ctx)).toEqual({ normalHits: 1, autoWoundHits: 0 })
  })
  it('a lethal-style hook makes the base hit auto-wound on a 6', () => {
    const lethal: ModifierHooks = {
      onHitRoll: (n) => (n === 6 ? { extraHits: 0, critAutoWound: true } : { extraHits: 0, critAutoWound: false }),
    }
    const b = buildBundle([lethal])
    expect(b.hitRoll(6, ctx)).toEqual({ normalHits: 0, autoWoundHits: 1 })
    expect(b.hitRoll(4, ctx)).toEqual({ normalHits: 1, autoWoundHits: 0 })
  })
  it('combines sustained + lethal correctly on a 6: extras are normal, only the crit auto-wounds', () => {
    const sustain: ModifierHooks = { onHitRoll: (n) => (n === 6 ? { extraHits: 1, critAutoWound: false } : { extraHits: 0, critAutoWound: false }) }
    const lethal: ModifierHooks = { onHitRoll: (n) => (n === 6 ? { extraHits: 0, critAutoWound: true } : { extraHits: 0, critAutoWound: false }) }
    const b = buildBundle([sustain, lethal])
    expect(b.hitRoll(6, ctx)).toEqual({ normalHits: 1, autoWoundHits: 1 }) // 1 extra normal + 1 auto-wounding crit
    expect(b.hitRoll(3, ctx)).toEqual({ normalHits: 1, autoWoundHits: 0 })
  })
})
