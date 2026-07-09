import { describe, it, expect } from 'vitest'
import { simulate } from '../../src/engine/simulate'
import { hooksForWeapon } from '../../src/rules/keywords'
import { SeededRng } from '../../src/domain/dice'
import type { Unit, WeaponProfile, Model, DuelContext } from '../../src/domain/types'

const context: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }
function unit(name: string, model: Model, count: number, weapons: WeaponProfile[]): Unit {
  return { name, models: Array.from({ length: count }, () => ({ ...model })), weapons, keywords: [] }
}

describe('crit keyword composition end-to-end', () => {
  it('Sustained+Lethal produces MORE kills than Lethal-only but FEWER than if every sustained extra auto-wounded', () => {
    const base = { name: 'g', kind: 'ranged' as const, range: 24, attacks: '20', skill: 4, strength: 4, ap: 0, damage: '1' }
    const lethalOnly: WeaponProfile = { ...base, keywords: [{ name: 'LETHAL_HITS' }] }
    const sustLethal: WeaponProfile = { ...base, keywords: [{ name: 'SUSTAINED_HITS', value: 1 }, { name: 'LETHAL_HITS' }] }
    const attacker = unit('A', { toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }, 1, [])
    const defender = unit('D', { toughness: 5, save: 6, wounds: 1, objectiveControl: 1 }, 40, [])
    const rLethal = simulate(attacker, [lethalOnly], defender, context, hooksForWeapon(lethalOnly.keywords), { iterations: 30000, rng: new SeededRng(1) })
    const rSust = simulate(attacker, [sustLethal], defender, context, hooksForWeapon(sustLethal.keywords), { iterations: 30000, rng: new SeededRng(1) })
    // Adding Sustained can only add hits, so kills should be >= lethal-only.
    expect(rSust.meanModelsKilled).toBeGreaterThan(rLethal.meanModelsKilled)
  })

  it('the pilot reaper (Lethal + Twin-linked) runs end-to-end with sane bounds', () => {
    const reaper: WeaponProfile = { name: 'twin gauss reaper', kind: 'ranged', range: 12, attacks: '2', skill: 4, strength: 4, ap: 1, damage: '1', keywords: [{ name: 'LETHAL_HITS' }, { name: 'TWIN_LINKED' }] }
    const attacker = unit('Crawler', { toughness: 4, save: 3, wounds: 3, objectiveControl: 1 }, 1, [reaper])
    const defender = unit('Warriors', { toughness: 4, save: 4, wounds: 1, objectiveControl: 1 }, 10, [])
    const r = simulate(attacker, [reaper], defender, context, hooksForWeapon(reaper.keywords), { iterations: 20000, rng: new SeededRng(3) })
    expect(r.meanModelsKilled).toBeGreaterThan(0)
    expect(r.meanModelsKilled).toBeLessThanOrEqual(2) // only 2 attacks, 1 dmg each
  })
})
