import { describe, it, expect } from 'vitest'
import { buildBundle, ModifierHooks, RollContext } from '../../src/engine/modifiers'

const ctx = {} as RollContext

describe('buildBundle', () => {
  it('defaults to 1 hit, no auto-wound, pass-through targets', () => {
    const b = buildBundle([])
    expect(b.hitRoll(5, ctx)).toEqual({ hits: 1, autoWound: false })
    expect(b.woundTarget(4, ctx)).toBe(4)
    expect(b.saveTarget(3, ctx)).toBe(3)
  })
  it('accumulates extra hits from multiple hooks', () => {
    const sustain: ModifierHooks = {
      onHitRoll: (n) => (n === 6 ? { hits: 2, autoWound: false } : { hits: 1, autoWound: false }),
    }
    const b = buildBundle([sustain])
    expect(b.hitRoll(6, ctx)).toEqual({ hits: 2, autoWound: false })
    expect(b.hitRoll(4, ctx)).toEqual({ hits: 1, autoWound: false })
  })
})
