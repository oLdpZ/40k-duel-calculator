import { describe, it, expect } from 'vitest'
import { applyMortalWounds, resolveWeaponAttacks, type DefenderState } from '../../src/engine/sequence'
import { buildBundle } from '../../src/engine/modifiers'
import { hooksForWeapon } from '../../src/rules/keywords'
import { openField } from '../../src/domain/types'
import type { Rng } from '../../src/domain/dice'
import type { Unit, WeaponProfile } from '../../src/domain/types'

const fixedRng = (v: number): Rng => ({ nextInt: () => v })

function freshState(models: number, modelWounds: number): DefenderState {
  return { models, woundsOnCurrent: 0, modelWounds, killed: 0, woundsDealt: 0 }
}

describe('applyMortalWounds', () => {
  it('spills across models (no FNP)', () => {
    const s = freshState(3, 2)
    applyMortalWounds(s, 5, undefined, fixedRng(1)) // rng unused without FNP
    expect(s.killed).toBe(2)            // 2 models (4 wounds) die
    expect(s.woundsDealt).toBe(5)
    expect(s.woundsOnCurrent).toBe(1)   // 5th wound on the 3rd model
    expect(s.models).toBe(1)
  })
  it('FNP prevents wounds (roll >= fnp)', () => {
    const s = freshState(3, 2)
    applyMortalWounds(s, 6, 5, fixedRng(6)) // 6 >= 5 -> all prevented
    expect(s.killed).toBe(0)
    expect(s.woundsDealt).toBe(0)
    const s2 = freshState(3, 2)
    applyMortalWounds(s2, 6, 5, fixedRng(1)) // 1 < 5 -> none prevented
    expect(s2.killed).toBe(3)
  })
})

describe('Devastating Wounds via the resolver bypasses saves', () => {
  // Attacker: 1 model, weapon A=60 fixed, always hits/wounds/crits (nat 6 handling irrelevant here
  // because we force crit via woundCritTarget through ANTI). Use ANTI to make every wound a crit.
  const weapon: WeaponProfile = {
    name: 'DevSpear', kind: 'ranged', range: 24, attacks: '60', skill: 2, strength: 8, ap: 0, damage: '1',
    keywords: [{ name: 'ANTI', target: 'INFANTRY', value: 2 }, { name: 'DEVASTATING_WOUNDS' }],
  }
  const attacker: Unit = { name: 'A', models: [{ toughness: 4, save: 6, wounds: 1, objectiveControl: 1 }], weapons: [weapon], keywords: [] }

  it('mortals ignore a 2+ save (damage still gets through)', () => {
    const bundle = buildBundle(hooksForWeapon(weapon.keywords))
    const state = freshState(200, 1)
    const defenderModel = { toughness: 4, save: 2, wounds: 1, objectiveControl: 1 } // 2+ armour
    // With ANTI-INFANTRY 2+ every non-1 wound roll is a crit -> mortal, no save.
    resolveWeaponAttacks(attacker, weapon, defenderModel, ['INFANTRY'], state, bundle, openField(), makeSeq())
    expect(state.killed).toBeGreaterThan(20) // ~ hits*wounds, saves bypassed; a 2+ save would otherwise stop most
  })
})

// deterministic-ish RNG: cycles 2..6 so hits (>=2) and wounds succeed, never rolling a natural 1
function makeSeq(): Rng {
  let i = 0
  return { nextInt: () => 2 + (i++ % 5) } // 2,3,4,5,6,2,...
}
