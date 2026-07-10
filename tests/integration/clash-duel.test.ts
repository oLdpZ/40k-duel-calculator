import { describe, it, expect } from 'vitest'
import { simulateClash, type Combatant } from '../../src/engine/clash'
import { SeededRng } from '../../src/domain/dice'
import type { Unit, WeaponProfile } from '../../src/domain/types'

function melee(overrides: Partial<WeaponProfile> = {}): WeaponProfile {
  return { name: 'Blade', kind: 'melee', range: 'melee', attacks: '4', skill: 3, strength: 5, ap: 1, damage: '1', keywords: [], ...overrides }
}
function unit(models: number, opts: Partial<{ toughness: number; save: number; wounds: number; reanimation: string }> = {}, weapons = [melee()], keywords: string[] = []): Unit {
  const m = { toughness: opts.toughness ?? 4, save: opts.save ?? 4, wounds: opts.wounds ?? 2, objectiveControl: 1 }
  const u: Unit = { name: 'U', models: Array.from({ length: models }, () => ({ ...m })), weapons, keywords }
  if (opts.reanimation) u.reanimation = opts.reanimation
  return u
}
function combatant(u: Unit, reanimate = false): Combatant {
  return { unit: u, weapons: u.weapons.filter((w) => w.kind === 'melee'), hooks: [], reanimate }
}

describe('simulateClash', () => {
  it('percentages sum to 1 and the attacker has the first-strike edge in a mirror match', () => {
    const a = combatant(unit(5))
    const b = combatant(unit(5))
    const r = simulateClash(a, b, { iterations: 20000, rng: new SeededRng(0xABCD) })
    expect(r.pAttackerWins + r.pDefenderWins + r.pStalemate).toBeCloseTo(1, 6)
    expect(r.pStalemate).toBeLessThan(0.05) // they can kill each other
    expect(r.pAttackerWins).toBeGreaterThanOrEqual(r.pDefenderWins) // strikes first
    expect(r.meanRounds).toBeGreaterThan(0)
  })

  it('a pair that cannot wound each other stalemates', () => {
    const weak = () => combatant(unit(3, { toughness: 12, save: 2, wounds: 3 }, [melee({ strength: 2, attacks: '3' })]))
    const r = simulateClash(weak(), weak(), { iterations: 5000, rng: new SeededRng(1), cap: 6 })
    expect(r.pStalemate).toBeGreaterThan(0.99)
    // meanRounds is not asserted: a natural 6 always wounds, so a vanishingly rare decisive outcome is possible even here
  })

  it('reanimation raises the defending side win rate', () => {
    const atkOff = combatant(unit(5, { reanimation: 'D3' }), false)
    const defOff = combatant(unit(5, { reanimation: 'D3' }), false)
    const off = simulateClash(atkOff, defOff, { iterations: 20000, rng: new SeededRng(7) })
    const atkOn = combatant(unit(5, { reanimation: 'D3' }), false)
    const defOn = combatant(unit(5, { reanimation: 'D3' }), true) // only defender reanimates
    const on = simulateClash(atkOn, defOn, { iterations: 20000, rng: new SeededRng(7) })
    expect(on.pDefenderWins).toBeGreaterThan(off.pDefenderWins)
  })
})
