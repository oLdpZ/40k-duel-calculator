import { describe, it, expect } from 'vitest'
import { SeededRng, rollD6, parseExpr, rollExpr } from '../../src/domain/dice'

describe('SeededRng', () => {
  it('is deterministic for a given seed', () => {
    const a = new SeededRng(42), b = new SeededRng(42)
    const seqA = Array.from({ length: 5 }, () => a.nextInt(6))
    const seqB = Array.from({ length: 5 }, () => b.nextInt(6))
    expect(seqA).toEqual(seqB)
  })
  it('stays within [1, max]', () => {
    const r = new SeededRng(1)
    for (let i = 0; i < 1000; i++) {
      const v = r.nextInt(6)
      expect(v).toBeGreaterThanOrEqual(1)
      expect(v).toBeLessThanOrEqual(6)
    }
  })
})

describe('parseExpr', () => {
  it('parses flats and dice', () => {
    expect(parseExpr('1')).toEqual({ dice: 0, sides: 0, flat: 1 })
    expect(parseExpr('D6')).toEqual({ dice: 1, sides: 6, flat: 0 })
    expect(parseExpr('2D6')).toEqual({ dice: 2, sides: 6, flat: 0 })
    expect(parseExpr('D6+2')).toEqual({ dice: 1, sides: 6, flat: 2 })
    expect(parseExpr('D3+3')).toEqual({ dice: 1, sides: 3, flat: 3 })
  })
})

describe('rollExpr', () => {
  it('flat returns the constant', () => {
    expect(rollExpr(parseExpr('3'), new SeededRng(1))).toBe(3)
  })
  it('D6+2 stays within [3, 8]', () => {
    const r = new SeededRng(7)
    for (let i = 0; i < 500; i++) {
      const v = rollExpr(parseExpr('D6+2'), r)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(8)
    }
  })
})
