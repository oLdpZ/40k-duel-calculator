import { describe, it, expect } from 'vitest'
import { ClashResultBuilder } from '../../src/engine/clashResult'

describe('ClashResultBuilder', () => {
  it('computes probabilities that sum to 1 and mean rounds over decisive outcomes', () => {
    const b = new ClashResultBuilder()
    b.record('attacker', 1)
    b.record('attacker', 3)
    b.record('defender', 2)
    b.record('stalemate', 10)
    const r = b.build(10)
    expect(r.iterations).toBe(4)
    expect(r.pAttackerWins).toBeCloseTo(0.5, 10)
    expect(r.pDefenderWins).toBeCloseTo(0.25, 10)
    expect(r.pStalemate).toBeCloseTo(0.25, 10)
    expect(r.pAttackerWins + r.pDefenderWins + r.pStalemate).toBeCloseTo(1, 10)
    expect(r.meanRounds).toBeCloseTo((1 + 3 + 2) / 3, 10) // decisive only
    expect(r.cap).toBe(10)
  })

  it('places decisive outcomes in the round distribution, excludes stalemates', () => {
    const b = new ClashResultBuilder()
    b.record('attacker', 1)
    b.record('defender', 1)
    b.record('stalemate', 5)
    const r = b.build(5)
    expect(r.roundDistribution[1]).toBeCloseTo(2 / 3, 10)
    expect(r.roundDistribution[5] ?? 0).toBe(0) // stalemate not in distribution
    expect(r.roundDistribution.length).toBe(6) // indices 0..cap
  })

  it('meanRounds is 0 when no decisive outcomes', () => {
    const b = new ClashResultBuilder()
    b.record('stalemate', 4)
    b.record('stalemate', 4)
    const r = b.build(4)
    expect(r.meanRounds).toBe(0)
    expect(r.pStalemate).toBe(1)
  })
})
