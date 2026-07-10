import { describe, it, expect } from 'vitest'
import { reanimate, type DefenderState } from '../../src/engine/sequence'

function state(p: Partial<DefenderState>): DefenderState {
  return { models: 1, woundsOnCurrent: 0, modelWounds: 1, killed: 0, woundsDealt: 0, ...p }
}

describe('reanimate', () => {
  it('heals only the damaged front model when the pool is small', () => {
    const s = state({ models: 3, woundsOnCurrent: 2, modelWounds: 3, killed: 2, woundsDealt: 8 })
    reanimate(s, 1, 5)
    expect(s.woundsOnCurrent).toBe(1)
    expect(s.woundsDealt).toBe(7)
    expect(s.models).toBe(3)
    expect(s.killed).toBe(2)
  })

  it('returns one full model when the pool equals modelWounds', () => {
    const s = state({ models: 2, woundsOnCurrent: 0, modelWounds: 2, killed: 3, woundsDealt: 6 })
    reanimate(s, 2, 5)
    expect(s.models).toBe(3)
    expect(s.killed).toBe(2)
    expect(s.woundsOnCurrent).toBe(0)
    expect(s.woundsDealt).toBe(4)
  })

  it('returns a partial model that becomes the new damaged front', () => {
    const s = state({ models: 2, woundsOnCurrent: 0, modelWounds: 3, killed: 3, woundsDealt: 9 })
    reanimate(s, 2, 5)
    expect(s.models).toBe(3)
    expect(s.killed).toBe(2)
    expect(s.woundsOnCurrent).toBe(1) // 3 - 2 restored
    expect(s.woundsDealt).toBe(7)
  })

  it('caps at starting strength and discards leftover reanimation', () => {
    const s = state({ models: 1, woundsOnCurrent: 0, modelWounds: 1, killed: 2, woundsDealt: 3 })
    reanimate(s, 10, 3)
    expect(s.models).toBe(3)
    expect(s.killed).toBe(0)
    expect(s.woundsDealt).toBe(1)
  })

  it('is a no-op on a wiped unit (permanent wipe)', () => {
    const s = state({ models: 0, woundsOnCurrent: 0, modelWounds: 2, killed: 5, woundsDealt: 10 })
    reanimate(s, 3, 5)
    expect(s.models).toBe(0)
    expect(s.killed).toBe(5)
    expect(s.woundsDealt).toBe(10)
  })

  it('heals the front model then returns a destroyed model with the leftover', () => {
    const s = state({ models: 1, woundsOnCurrent: 1, modelWounds: 2, killed: 2, woundsDealt: 5 })
    reanimate(s, 4, 3)
    expect(s.models).toBe(3)
    expect(s.killed).toBe(0)
    expect(s.woundsOnCurrent).toBe(1)
    expect(s.woundsDealt).toBe(1)
  })
})
