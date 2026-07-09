import { describe, it, expect } from 'vitest'
import { simulate } from '../../src/engine/simulate'
import { SeededRng } from '../../src/domain/dice'
import type { Unit, WeaponProfile, Model, DuelContext } from '../../src/domain/types'

const context: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }

function unit(name: string, model: Model, count: number, weapons: WeaponProfile[]): Unit {
  return { name, models: Array.from({ length: count }, () => ({ ...model })), weapons, keywords: [] }
}

describe('simulate', () => {
  it('matches hand math for a simple case within tolerance', () => {
    // 10 shots, hit 3+ (2/3), wound 2+ (5/6, since strength 8 >= toughness 4*2), no save (save 7 fails always via ap), dmg 1, T=defender 1W.
    // expected kills = 10 * 2/3 * 5/6 = 5.556...
    const weapon: WeaponProfile = {
      name: 'gun', kind: 'ranged', range: 24, attacks: '10',
      skill: 3, strength: 8, ap: 6, damage: '1', keywords: [],
    }
    const attacker = unit('A', { toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }, 1, [weapon])
    const defender = unit('D', { toughness: 4, save: 7, wounds: 1, objectiveControl: 1 }, 20, [])
    const r = simulate(attacker, [weapon], defender, context, [], { iterations: 40000, rng: new SeededRng(123) })
    expect(r.meanModelsKilled).toBeGreaterThan(5.2)
    expect(r.meanModelsKilled).toBeLessThan(5.9)
  })

  it('is reproducible with a fixed seed', () => {
    const weapon: WeaponProfile = {
      name: 'gun', kind: 'ranged', range: 24, attacks: '5',
      skill: 3, strength: 5, ap: 1, damage: '1', keywords: [],
    }
    const attacker = unit('A', { toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }, 1, [weapon])
    const defender = unit('D', { toughness: 4, save: 4, wounds: 1, objectiveControl: 1 }, 10, [])
    const r1 = simulate(attacker, [weapon], defender, context, [], { iterations: 5000, rng: new SeededRng(7) })
    const r2 = simulate(attacker, [weapon], defender, context, [], { iterations: 5000, rng: new SeededRng(7) })
    expect(r1.meanModelsKilled).toBe(r2.meanModelsKilled)
  })
})
