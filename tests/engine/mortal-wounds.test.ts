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

describe('applyMortalWounds — Devastating Wounds one-model cap (11e 24.10)', () => {
  // "Mortal wounds inflicted by [DEVASTATING WOUNDS] weapons can damage a maximum of one
  //  model for each critical wound; any remaining mortal wounds inflicted by that attack are lost."
  it('caps at one 1-wound model per critical wound; remaining mortals are lost', () => {
    const s = freshState(3, 1)
    applyMortalWounds(s, 3, undefined, fixedRng(1), true) // D3=3 mortals from one crit, single-model
    expect(s.killed).toBe(1)          // only ONE model dies
    expect(s.woundsDealt).toBe(1)     // only 1 wound landed; the other 2 are lost
    expect(s.woundsOnCurrent).toBe(0)
    expect(s.models).toBe(2)
  })
  it('multi-wound model: fills exactly one model, then loses the rest', () => {
    const s = freshState(3, 2)
    applyMortalWounds(s, 5, undefined, fixedRng(1), true) // 2 wounds kill it, remaining 3 lost
    expect(s.killed).toBe(1)
    expect(s.woundsDealt).toBe(2)
    expect(s.woundsOnCurrent).toBe(0)
    expect(s.models).toBe(2)
  })
  it('single-model + FNP: a fully-prevented salvo kills nothing (cap not wrongly triggered)', () => {
    const s = freshState(3, 1)
    applyMortalWounds(s, 3, 4, fixedRng(6), true) // 6 >= 4 -> every mortal prevented
    expect(s.killed).toBe(0)
    expect(s.woundsDealt).toBe(0)
    expect(s.models).toBe(3)
  })
  it('single-model + FNP: unprevented mortals still cap at one model', () => {
    const s = freshState(3, 1)
    applyMortalWounds(s, 3, 4, fixedRng(1), true) // 1 < 4 -> none prevented; first kill caps it
    expect(s.killed).toBe(1)
    expect(s.woundsDealt).toBe(1) // remaining 2 mortals lost
    expect(s.models).toBe(2)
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

  it('D>1 mortals kill at most one model per crit — no spill through the resolver (11e 24.10)', () => {
    const dev3: WeaponProfile = {
      name: 'DevCannon', kind: 'ranged', range: 24, attacks: '60', skill: 2, strength: 8, ap: 0, damage: '3',
      keywords: [{ name: 'ANTI', target: 'INFANTRY', value: 2 }, { name: 'DEVASTATING_WOUNDS' }],
    }
    const atk: Unit = { name: 'A', models: [{ toughness: 4, save: 6, wounds: 1, objectiveControl: 1 }], weapons: [dev3], keywords: [] }
    const bundle = buildBundle(hooksForWeapon(dev3.keywords))
    const state = freshState(200, 1)                     // large pool of 1-wound models
    const defenderModel = { toughness: 4, save: 2, wounds: 1, objectiveControl: 1 }
    // 60 attacks, every one a crit wound -> 60 mortal salvos of 3; each may kill only ONE model.
    resolveWeaponAttacks(atk, dev3, defenderModel, ['INFANTRY'], state, bundle, openField(), makeSeq())
    expect(state.killed).toBe(60) // one kill per crit; spilling would give 180
  })
})

// deterministic-ish RNG: cycles 2..6 so hits (>=2) and wounds succeed, never rolling a natural 1
function makeSeq(): Rng {
  let i = 0
  return { nextInt: () => 2 + (i++ % 5) } // 2,3,4,5,6,2,...
}
