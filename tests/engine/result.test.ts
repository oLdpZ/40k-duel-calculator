import { describe, it, expect } from 'vitest'
import { DamageResultBuilder } from '../../src/engine/result'

describe('DamageResult', () => {
  it('computes means and distribution over recorded samples', () => {
    const b = new DamageResultBuilder()
    b.record(0, 0); b.record(2, 4); b.record(2, 5); b.record(4, 9)
    const r = b.build(4)
    expect(r.iterations).toBe(4)
    expect(r.meanModelsKilled).toBeCloseTo(2, 5)
    expect(r.meanWounds).toBeCloseTo(4.5, 5)
    expect(r.killDistribution[2]).toBeCloseTo(0.5, 5)
    expect(r.pAtLeast(2)).toBeCloseTo(0.75, 5)
    expect(r.pWipe()).toBeCloseTo(0.25, 5)
  })
})
