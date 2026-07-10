import { describe, it, expect } from 'vitest'
import { runClash } from '../src/ui/duel'
import type { Unit, WeaponProfile } from '../src/domain/types'

function melee(overrides: Partial<WeaponProfile> = {}): WeaponProfile {
  return { name: 'Blade', kind: 'melee', range: 'melee', attacks: '4', skill: 3, strength: 5, ap: 1, damage: '1', keywords: [], ...overrides }
}
function unit(models: number, opts: Partial<{ reanimation: string }> = {}): Unit {
  const m = { toughness: 4, save: 4, wounds: 2, objectiveControl: 1 }
  const u: Unit = { name: 'U', models: Array.from({ length: models }, () => ({ ...m })), weapons: [melee()], keywords: [] }
  if (opts.reanimation) u.reanimation = opts.reanimation
  return u
}

describe('runClash', () => {
  it('returns clash probabilities summing to 1', () => {
    const r = runClash(unit(5), unit(5), false, false)
    expect(r.pAttackerWins + r.pDefenderWins + r.pStalemate).toBeCloseTo(1, 6)
  })
  it('the defender reanimation flag raises the defender win rate', () => {
    const off = runClash(unit(5, { reanimation: 'D3' }), unit(5, { reanimation: 'D3' }), false, false)
    const on = runClash(unit(5, { reanimation: 'D3' }), unit(5, { reanimation: 'D3' }), false, true)
    expect(on.pDefenderWins).toBeGreaterThan(off.pDefenderWins)
  })
})
