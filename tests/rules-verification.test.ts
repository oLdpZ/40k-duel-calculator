import { describe, it, expect } from 'vitest'
import { SeededRng } from '../src/domain/dice'
import { openField } from '../src/domain/types'
import type { Unit, Model, WeaponProfile } from '../src/domain/types'
import { simulate } from '../src/engine/simulate'
import { woundTargetFor } from '../src/engine/sequence'
import { benefitOfCover } from '../src/rules/cover'
import { buildExtraHooks, weaponKeywordHooks } from '../src/ui/duel'
import type { ModifierHooks } from '../src/engine/modifiers'

/**
 * Rules-fidelity verification: build fully-controlled matchups and check the
 * Monte Carlo engine reproduces the values derived BY HAND from the 11th-edition
 * core rules. All defenders are W1 / D1 so mean models killed == expected unsaved
 * wounds, which isolates each mechanic cleanly.
 */

const ITER = 80000
const SEED = 0xd00d

function weapon(over: Partial<WeaponProfile>): WeaponProfile {
  return { name: 'W', kind: 'ranged', range: 24, attacks: '12', skill: 3, strength: 4, ap: 0, damage: '1', keywords: [], ...over }
}
function attackerWith(weapons: WeaponProfile[]): Unit {
  return { name: 'A', models: [{ toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }], weapons, keywords: [] }
}
function defenderOf(over: Partial<Model>, count = 300): Unit {
  const m: Model = { toughness: 4, save: 5, wounds: 1, objectiveControl: 1, ...over }
  return { name: 'D', models: Array.from({ length: count }, () => ({ ...m })), weapons: [], keywords: [] }
}

function meanKilled(attacker: Unit, weapons: WeaponProfile[], defender: Unit, hooks: ModifierHooks[]): number {
  return simulate(attacker, weapons, defender, openField(), hooks, { iterations: ITER, rng: new SeededRng(SEED) }).meanModelsKilled
}

// ---- analytic building blocks (straight from the rules) ----
const pHit = (hitTarget: number) => (7 - hitTarget) / 6
const pWound = (S: number, T: number) => (7 - woundTargetFor(S, T)) / 6
const saveTarget = (save: number, ap: number, invuln?: number) => {
  const armour = save + ap
  return invuln !== undefined ? Math.min(armour, invuln) : armour
}
const pFail = (t: number) => 1 - (t >= 7 ? 0 : (7 - t) / 6)

function expectClose(actual: number, expected: number, msg: string) {
  const tol = Math.max(0.04, expected * 0.03)
  expect(Math.abs(actual - expected), `${msg}: got ${actual.toFixed(3)}, expected ~${expected.toFixed(3)}`).toBeLessThan(tol)
}

const A = 12 // fixed attacks per weapon

describe('rules verification — hit/wound/save chain', () => {
  it('vanilla: BS3+ S4 vs T4 Sv5+ AP0', () => {
    const w = weapon({})
    const def = defenderOf({ toughness: 4, save: 5 })
    const exp = A * pHit(3) * pWound(4, 4) * pFail(saveTarget(5, 0))
    expectClose(meanKilled(attackerWith([w]), [w], def, []), exp, 'vanilla')
  })

  it('11e Benefit of Cover worsens the HIT roll by 1 (not the save)', () => {
    const w = weapon({})
    const def = defenderOf({ toughness: 4, save: 5 })
    const exp = A * pHit(4) * pWound(4, 4) * pFail(saveTarget(5, 0)) // hitTarget 3 -> 4
    expectClose(meanKilled(attackerWith([w]), [w], def, [benefitOfCover()]), exp, 'cover -1 to hit')
  })

  it('AP + invulnerable: save uses the better of armour and invuln', () => {
    const w = weapon({ strength: 5, ap: 4 }) // AP-4
    const def = defenderOf({ toughness: 4, save: 3, invuln: 5 })
    // armour 3+4=7 (fails), invuln 5 -> engine uses 5
    const exp = A * pHit(3) * pWound(5, 4) * pFail(saveTarget(3, 4, 5))
    expect(saveTarget(3, 4, 5)).toBe(5)
    expectClose(meanKilled(attackerWith([w]), [w], def, []), exp, 'invuln cap')
  })

  it('Feel No Pain reduces damage getting through', () => {
    const w = weapon({})
    const def = defenderOf({ toughness: 4, save: 5, feelNoPain: 6 })
    const pfnp = (7 - 6) / 6
    const exp = A * pHit(3) * pWound(4, 4) * pFail(saveTarget(5, 0)) * (1 - pfnp)
    expectClose(meanKilled(attackerWith([w]), [w], def, []), exp, 'FNP 6+')
  })
})

describe('rules verification — weapon keywords (via the UI hook wiring)', () => {
  it('Lethal Hits: natural 6 auto-wounds (raises output over vanilla)', () => {
    const w = weapon({ strength: 3, keywords: [{ name: 'LETHAL_HITS' }] }) // S3 vs T6 -> wound on 6+
    const def = defenderOf({ toughness: 6, save: 5 })
    const perAttackPreSave = 1 / 6 + ((6 - 3) / 6) * pWound(3, 6) // nat6 auto + normal hits roll to wound
    const exp = A * perAttackPreSave * pFail(saveTarget(5, 0))
    const vanilla = A * pHit(3) * pWound(3, 6) * pFail(saveTarget(5, 0))
    const got = meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w]))
    expectClose(got, exp, 'lethal hits')
    expect(got).toBeGreaterThan(vanilla + 0.2) // proves the keyword is actually applied
  })

  it('Sustained Hits 2: natural 6 adds 2 extra normal hits', () => {
    const w = weapon({ keywords: [{ name: 'SUSTAINED_HITS', value: 2 }] })
    const def = defenderOf({ toughness: 4, save: 5 })
    const normalHitsPerAttack = (1 / 6) * (1 + 2) + (6 - 3) / 6 // nat6 -> 3 hits, {3,4,5} -> 1 hit
    const exp = A * normalHitsPerAttack * pWound(4, 4) * pFail(saveTarget(5, 0))
    expectClose(meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w])), exp, 'sustained 2')
  })

  it('Twin-linked re-rolls a failed wound roll (11e: re-roll the wound roll, not -1 to target)', () => {
    const w = weapon({ keywords: [{ name: 'TWIN_LINKED' }] }) // S4 vs T4 -> wound on 4+
    const def = defenderOf({ toughness: 4, save: 5 })
    const pw = pWound(4, 4) // 0.5 single-roll wound probability
    const pwReroll = 1 - (1 - pw) * (1 - pw) // re-roll the failures -> 0.75 (NOT the 0.667 that -1-to-target gives)
    const exp = A * pHit(3) * pwReroll * pFail(saveTarget(5, 0))
    expectClose(meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w])), exp, 'twin-linked reroll')
  })

  it('keywords do NOT leak across weapons fired together (per-weapon scoping)', () => {
    const lethal = weapon({ name: 'Lethal', strength: 3, keywords: [{ name: 'LETHAL_HITS' }] })
    const plain = weapon({ name: 'Plain', strength: 3, keywords: [] })
    const def = defenderOf({ toughness: 6, save: 5 }, 400)
    const weapons = [lethal, plain]

    const eLethal = A * (1 / 6 + ((6 - 3) / 6) * pWound(3, 6)) * pFail(saveTarget(5, 0))
    const ePlain = A * pHit(3) * pWound(3, 6) * pFail(saveTarget(5, 0))
    const expIsolated = eLethal + ePlain
    const expLeaked = 2 * eLethal // what we'd get if Lethal wrongly applied to both

    const got = meanKilled(attackerWith(weapons), weapons, def, weaponKeywordHooks(weapons))
    expectClose(got, expIsolated, 'multi-weapon isolation')
    expect(got).toBeLessThan(expLeaked - 0.3) // Lethal must not bleed onto the plain weapon
  })
})

describe('rules verification — cumulative hit modifiers capped at ±1', () => {
  it('cover (−1) + an extra −1 chip still caps at −1 total', () => {
    const w = weapon({})
    const def = defenderOf({ toughness: 4, save: 5 })
    const hooks = [benefitOfCover(), ...buildExtraHooks(false, true)]
    const expCapped = A * pHit(4) * pWound(4, 4) * pFail(saveTarget(5, 0)) // 3 -> 4, NOT 5
    const expUncapped = A * pHit(5) * pWound(4, 4) * pFail(saveTarget(5, 0))
    const got = meanKilled(attackerWith([w]), [w], def, hooks)
    expectClose(got, expCapped, 'capped at -1')
    expect(got).toBeGreaterThan(expUncapped + 0.2)
  })

  it('a +1 chip cancels cover’s −1 back to the base skill', () => {
    const w = weapon({})
    const def = defenderOf({ toughness: 4, save: 5 })
    const hooks = [benefitOfCover(), ...buildExtraHooks(true, false)]
    const exp = A * pHit(3) * pWound(4, 4) * pFail(saveTarget(5, 0)) // net 0 -> base 3+
    expectClose(meanKilled(attackerWith([w]), [w], def, hooks), exp, '+1 cancels cover')
  })
})

describe('rules verification — Anti-X and Devastating Wounds', () => {
  it('Anti-X makes more wounds crit vs a matching target (auto-wound), nothing vs a non-matching one', () => {
    // S3 vs T6 normally wounds on 6+ (1/6). Anti-VEHICLE 2+ -> every non-1 roll is a crit wound (auto-wounds).
    const w = weapon({ strength: 3, keywords: [{ name: 'ANTI', target: 'VEHICLE', value: 2 }] })
    const vehicle = { ...defenderOf({ toughness: 6, save: 5 }), keywords: ['VEHICLE'] }
    const infantry = { ...defenderOf({ toughness: 6, save: 5 }), keywords: ['INFANTRY'] }
    // vs VEHICLE: wound prob ~ P(roll>=2) = 5/6; vs INFANTRY: unchanged 1/6.
    const expVeh = A * pHit(3) * (5 / 6) * pFail(saveTarget(5, 0))
    const expInf = A * pHit(3) * pWound(3, 6) * pFail(saveTarget(5, 0))
    expectClose(meanKilled(attackerWith([w]), [w], vehicle, weaponKeywordHooks([w])), expVeh, 'anti vs vehicle')
    expectClose(meanKilled(attackerWith([w]), [w], infantry, weaponKeywordHooks([w])), expInf, 'anti vs infantry')
  })

  it('Devastating Wounds mortals bypass even a 2+ save', () => {
    // Only natural-6 wounds are crits here (no Anti). Those become mortals (no save); non-crit wounds are saved by 2+.
    const w = weapon({ strength: 4, keywords: [{ name: 'DEVASTATING_WOUNDS' }] })
    const def = defenderOf({ toughness: 4, save: 2 }) // 2+ armour saves almost everything normal
    // crit wounds = natural 6 = 1/6 of hits; they wound and deal 1 mortal each (no save). Non-crit wounds mostly saved.
    const critMortals = A * pHit(3) * (1 / 6) // nat-6 wounds -> 1 mortal each (D1)
    const normalThrough = A * pHit(3) * (pWound(4, 4) - 1 / 6) * pFail(saveTarget(2, 0))
    const exp = critMortals + normalThrough
    expectClose(meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w])), exp, 'dev wounds bypass 2+')
  })

  it('Anti + Devastating together: every crit vs the target becomes a mortal', () => {
    // Anti-VEHICLE 2+ -> non-1 wound rolls crit -> Dev Wounds -> mortals (no save), D1.
    const w = weapon({ strength: 3, keywords: [{ name: 'ANTI', target: 'VEHICLE', value: 2 }, { name: 'DEVASTATING_WOUNDS' }] })
    const def = { ...defenderOf({ toughness: 6, save: 2 }), keywords: ['VEHICLE'] }
    const exp = A * pHit(3) * (5 / 6) // ~5/6 of hits crit -> 1 mortal each, saves bypassed
    expectClose(meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w])), exp, 'anti+dev mortals')
  })

  it('FNP reduces Devastating mortals', () => {
    const w = weapon({ strength: 3, keywords: [{ name: 'ANTI', target: 'VEHICLE', value: 2 }, { name: 'DEVASTATING_WOUNDS' }] })
    const def = { ...defenderOf({ toughness: 6, save: 7, feelNoPain: 5 }), keywords: ['VEHICLE'] }
    const exp = A * pHit(3) * (5 / 6) * (1 - (7 - 5) / 6) // FNP 5+ prevents 1/3
    expectClose(meanKilled(attackerWith([w]), [w], def, weaponKeywordHooks([w])), exp, 'fnp vs mortals')
  })
})
