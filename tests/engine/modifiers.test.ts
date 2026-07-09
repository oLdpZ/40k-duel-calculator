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

describe('hitTarget with the +/-1 cap', () => {
  const ctx = {} as RollContext
  it('passes the base through with no hooks', () => {
    expect(buildBundle([]).hitTarget(3, ctx)).toBe(3)
  })
  it('applies a single +1-to-hit (lower target) and a single worsen (raise target)', () => {
    const better: ModifierHooks = { onHitTarget: (t) => t - 1 }
    const worse: ModifierHooks = { onHitTarget: (t) => t + 1 }
    expect(buildBundle([better]).hitTarget(4, ctx)).toBe(3)
    expect(buildBundle([worse]).hitTarget(4, ctx)).toBe(5)
  })
  it('caps cumulative modifiers at +/-1 total', () => {
    const worse: ModifierHooks = { onHitTarget: (t) => t + 1 }
    expect(buildBundle([worse, worse, worse]).hitTarget(4, ctx)).toBe(5) // not 7
    const better: ModifierHooks = { onHitTarget: (t) => t - 1 }
    expect(buildBundle([better, better]).hitTarget(4, ctx)).toBe(3) // not 2
  })
  it('never floors below 2', () => {
    const better: ModifierHooks = { onHitTarget: (t) => t - 1 }
    expect(buildBundle([better]).hitTarget(2, ctx)).toBe(2)
  })
})

describe('woundCritTarget and devastating', () => {
  const ctx = { defenderKeywords: ['VEHICLE'] } as unknown as import('../../src/engine/modifiers').RollContext
  it('defaults the crit-wound target to 6 and no devastating', () => {
    const b = buildBundle([])
    expect(b.woundCritTarget(ctx)).toBe(6)
    expect(b.devastating(ctx)).toBe(false)
  })
  it('lowers the crit-wound target via a hook, floored at 2', () => {
    const anti2: ModifierHooks = { onWoundCritTarget: (base) => Math.min(base, 2) }
    expect(buildBundle([anti2]).woundCritTarget(ctx)).toBe(2)
    const anti1: ModifierHooks = { onWoundCritTarget: () => 1 }
    expect(buildBundle([anti1]).woundCritTarget(ctx)).toBe(2) // floor
  })
  it('reports devastating when any hook says so', () => {
    const dev: ModifierHooks = { devastatingWounds: () => true }
    expect(buildBundle([dev]).devastating(ctx)).toBe(true)
  })
})
