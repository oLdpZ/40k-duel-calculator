import { describe, it, expect } from 'vitest'
import { benefitOfCover } from '../../src/rules/cover'
import type { RollContext } from '../../src/engine/modifiers'

function rc(cover: boolean, save: number, ap: number): RollContext {
  return {
    attacker: { name: '', models: [], weapons: [], keywords: [] },
    weapon: { name: '', kind: 'ranged', range: 24, attacks: '1', skill: 3, strength: 4, ap, damage: '1', keywords: [] },
    defender: { toughness: 4, save, wounds: 1, objectiveControl: 1 },
    context: { defenderTerrain: { obscured: cover ? 'partial' : 'none', hiddenEligible: false } },
  }
}

describe('benefitOfCover', () => {
  it('improves the save target by 1 when in cover', () => {
    const h = benefitOfCover()
    expect(h.onSaveTarget!(4, rc(true, 4, 1))).toBe(3)
  })
  it('does nothing when not in cover', () => {
    const h = benefitOfCover()
    expect(h.onSaveTarget!(4, rc(false, 4, 1))).toBe(4)
  })
  it('does not help a 3+ save against AP0 (core exception)', () => {
    const h = benefitOfCover()
    expect(h.onSaveTarget!(3, rc(true, 3, 0))).toBe(3)
  })
  it('floors improved target at 2', () => {
    const h = benefitOfCover()
    expect(h.onSaveTarget!(2, rc(true, 2, 1))).toBe(2)
  })
})
