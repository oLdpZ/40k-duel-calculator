import { describe, it, expect } from 'vitest'
import { resolveWeaponAttacks, DefenderState, woundTargetFor } from '../../src/engine/sequence'
import { buildBundle } from '../../src/engine/modifiers'
import { SeededRng } from '../../src/domain/dice'
import type { Unit, WeaponProfile, Model, DuelContext } from '../../src/domain/types'

describe('woundTargetFor', () => {
  it('applies the S vs T table', () => {
    expect(woundTargetFor(8, 4)).toBe(2) // >=2x
    expect(woundTargetFor(5, 4)).toBe(3) // >
    expect(woundTargetFor(4, 4)).toBe(4) // ==
    expect(woundTargetFor(3, 4)).toBe(5) // <
    expect(woundTargetFor(2, 4)).toBe(6) // <=half
  })
})

const attacker: Unit = { name: 'A', models: [], weapons: [], keywords: [] }
const context: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }

describe('resolveWeaponAttacks', () => {
  it('a strong reliable weapon eventually kills a weak model', () => {
    const weapon: WeaponProfile = {
      name: 'test gun', kind: 'ranged', range: 24, attacks: '10',
      skill: 2, strength: 8, ap: 2, damage: '2', keywords: [],
    }
    const defender: Model = { toughness: 3, save: 5, wounds: 1, objectiveControl: 1 }
    const state: DefenderState = { models: 5, woundsOnCurrent: 0, modelWounds: 1, killed: 0, woundsDealt: 0 }
    resolveWeaponAttacks(attacker, weapon, defender, state, buildBundle([]), context, new SeededRng(3))
    expect(state.killed).toBeGreaterThan(0)
    expect(state.killed).toBeLessThanOrEqual(5)
  })

  it('never exceeds the number of models present', () => {
    const weapon: WeaponProfile = {
      name: 'overkill', kind: 'ranged', range: 24, attacks: '50',
      skill: 2, strength: 10, ap: 3, damage: '3', keywords: [],
    }
    const defender: Model = { toughness: 3, save: 6, wounds: 1, objectiveControl: 1 }
    const state: DefenderState = { models: 3, woundsOnCurrent: 0, modelWounds: 1, killed: 0, woundsDealt: 0 }
    resolveWeaponAttacks(attacker, weapon, defender, state, buildBundle([]), context, new SeededRng(9))
    expect(state.killed).toBe(3)
  })
})
