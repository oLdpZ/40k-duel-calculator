import { Rng, parseExpr, rollExpr } from '../domain/dice'
import type { Unit, WeaponProfile, Model, DuelContext } from '../domain/types'
import type { ModifierBundle, RollContext } from './modifiers'

export interface DefenderState {
  models: number // models still alive
  woundsOnCurrent: number // wounds already suffered by the front model
  modelWounds: number // wounds characteristic of each model
  killed: number
  woundsDealt: number
}

export function woundTargetFor(strength: number, toughness: number): number {
  if (strength >= toughness * 2) return 2
  if (strength > toughness) return 3
  if (strength === toughness) return 4
  if (strength * 2 <= toughness) return 6
  return 5
}

function saveTargetFor(model: Model, weaponAp: number, bundle: ModifierBundle, rc: RollContext): number {
  const armour = model.save + weaponAp // ap stored as positive magnitude
  const best = model.invuln !== undefined ? Math.min(armour, model.invuln) : armour
  return bundle.saveTarget(best, rc)
}

function applyDamage(state: DefenderState, damage: number): void {
  let remaining = damage
  while (remaining > 0 && state.models > 0) {
    const left = state.modelWounds - state.woundsOnCurrent
    if (remaining >= left) {
      // model dies; excess damage does NOT spill to the next model
      state.models -= 1
      state.killed += 1
      state.woundsDealt += left
      state.woundsOnCurrent = 0
      remaining = 0 // damage does not carry over between models
    } else {
      state.woundsOnCurrent += remaining
      state.woundsDealt += remaining
      remaining = 0
    }
  }
}

export function applyMortalWounds(
  state: DefenderState,
  amount: number,
  feelNoPain: number | undefined,
  rng: Rng,
  singleModel = false,
): void {
  for (let i = 0; i < amount; i++) {
    if (state.models <= 0) return
    if (feelNoPain !== undefined && rng.nextInt(6) >= feelNoPain) continue // prevented
    state.woundsOnCurrent += 1
    state.woundsDealt += 1
    if (state.woundsOnCurrent >= state.modelWounds) {
      state.models -= 1
      state.killed += 1
      state.woundsOnCurrent = 0
      // 11e 24.10: [DEVASTATING WOUNDS] mortals damage at most one model per critical
      // wound; any remaining mortal wounds are lost (they do NOT spill to the next model).
      if (singleModel) return
    }
  }
}

export function reanimate(state: DefenderState, amount: number, startingModels: number): void {
  if (state.models <= 0) return // wiped units are off the table and do not reanimate (permanent)
  let pool = amount
  // 1. heal the damaged front model to full first
  if (state.woundsOnCurrent > 0) {
    const heal = Math.min(pool, state.woundsOnCurrent)
    state.woundsOnCurrent -= heal
    state.woundsDealt = Math.max(0, state.woundsDealt - heal)
    pool -= heal
  }
  // 2. return destroyed models one at a time, up to starting strength
  while (pool > 0 && state.models < startingModels) {
    const add = Math.min(pool, state.modelWounds)
    state.models += 1
    state.killed -= 1
    state.woundsDealt = Math.max(0, state.woundsDealt - add)
    pool -= add
    if (add < state.modelWounds) {
      state.woundsOnCurrent = state.modelWounds - add // returned partial: new damaged front
      break
    }
    state.woundsOnCurrent = 0
  }
}

export function resolveWeaponAttacks(
  attacker: Unit,
  weapon: WeaponProfile,
  defender: Model,
  defenderKeywords: string[],
  state: DefenderState,
  bundle: ModifierBundle,
  context: DuelContext,
  rng: Rng,
): void {
  const rc: RollContext = { attacker, weapon, defender, defenderKeywords, context }
  const attacks = rollExpr(parseExpr(weapon.attacks), rng)
  const damageExpr = parseExpr(weapon.damage)
  const woundTarget = bundle.woundTarget(woundTargetFor(weapon.strength, defender.toughness), rc)
  const hitTarget = bundle.hitTarget(weapon.skill, rc)
  const woundCritTarget = bundle.woundCritTarget(rc)
  const devastating = bundle.devastating(rc)

  for (let a = 0; a < attacks; a++) {
    if (state.models <= 0) return
    const hitRoll = rng.nextInt(6)
    const hitSuccess = hitRoll === 6 || (hitRoll !== 1 && hitRoll >= hitTarget)
    if (!hitSuccess) continue
    const { normalHits, autoWoundHits } = bundle.hitRoll(hitRoll, rc)
    const totalHits = normalHits + autoWoundHits

    for (let h = 0; h < totalHits; h++) {
      const isAutoWound = h < autoWoundHits
      let wounded = isAutoWound
      let isCritWound = false
      if (!isAutoWound) {
        let woundRoll = rng.nextInt(6)
        isCritWound = woundRoll !== 1 && woundRoll >= woundCritTarget
        wounded = isCritWound || woundRoll === 6 || (woundRoll !== 1 && woundRoll >= woundTarget)
        // Twin-linked (11e): re-roll a failed wound roll once; the new roll can itself crit.
        if (!wounded && bundle.rerollWound(rc)) {
          woundRoll = rng.nextInt(6)
          isCritWound = woundRoll !== 1 && woundRoll >= woundCritTarget
          wounded = isCritWound || woundRoll === 6 || (woundRoll !== 1 && woundRoll >= woundTarget)
        }
      }
      if (!wounded) continue

      if (isCritWound && devastating) {
        const mortal = rollExpr(damageExpr, rng)
        applyMortalWounds(state, mortal, defender.feelNoPain, rng, true) // one model max per crit (11e 24.10)
        if (state.models <= 0) return
        continue // Devastating Wounds: no save roll, attack sequence ends
      }

      const saveRoll = rng.nextInt(6)
      const saveTarget = saveTargetFor(defender, weapon.ap, bundle, rc)
      const saved = saveRoll !== 1 && saveRoll >= saveTarget
      if (saved) continue

      let dmg = rollExpr(damageExpr, rng)
      if (defender.feelNoPain !== undefined) {
        let prevented = 0
        for (let d = 0; d < dmg; d++) {
          if (rng.nextInt(6) >= defender.feelNoPain) prevented++
        }
        dmg -= prevented
      }
      if (dmg > 0) applyDamage(state, dmg)
      if (state.models <= 0) return
    }
  }
}
