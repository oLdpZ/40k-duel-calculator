import { Rng, SeededRng, parseExpr, rollExpr } from '../domain/dice'
import { openField } from '../domain/types'
import type { Unit, WeaponProfile } from '../domain/types'
import { buildBundle, ModifierBundle, ModifierHooks } from './modifiers'
import { resolveWeaponAttacks, reanimate, DefenderState } from './sequence'
import { ClashResult, ClashResultBuilder, type ClashWinner } from './clashResult'
import { DEFAULT_ITERATIONS } from './simulate'

export interface Combatant {
  unit: Unit
  weapons: WeaponProfile[] // melee weapons to use (already filtered)
  hooks: ModifierHooks[] // per-weapon keyword hooks (from weaponKeywordHooks)
  reanimate: boolean // apply Reanimation Protocols for this side
}

function freshState(unit: Unit): DefenderState {
  const m = unit.models[0]
  if (!m) throw new Error('Combatant has no models')
  return { models: unit.models.length, woundsOnCurrent: 0, modelWounds: m.wounds, killed: 0, woundsDealt: 0 }
}

/** One side strikes the other with all surviving models × all its melee weapons.
 *  `attackingModels` is captured by the caller before the strike (the actor's own
 *  count doesn't change while it attacks). Immediate removal: stop at 0 models. */
function strike(actor: Combatant, attackingModels: number, target: Combatant, targetState: DefenderState, bundle: ModifierBundle, rng: Rng): void {
  const targetModel = target.unit.models[0]
  if (!targetModel) return
  for (let m = 0; m < attackingModels; m++) {
    for (const weapon of actor.weapons) {
      if (targetState.models <= 0) return
      resolveWeaponAttacks(actor.unit, weapon, targetModel, target.unit.keywords, targetState, bundle, openField(), rng)
    }
  }
}

export function resolveClash(
  attacker: Combatant,
  defender: Combatant,
  bundleA: ModifierBundle,
  bundleB: ModifierBundle,
  cap: number,
  rng: Rng,
): { winner: ClashWinner; round: number } {
  const stateA = freshState(attacker.unit)
  const stateB = freshState(defender.unit)
  const startA = attacker.unit.models.length
  const startB = defender.unit.models.length
  let firstIsA = true
  let round = 1
  for (;;) {
    const F = firstIsA ? attacker : defender
    const stateF = firstIsA ? stateA : stateB
    const bundleF = firstIsA ? bundleA : bundleB
    const startF = firstIsA ? startA : startB
    const S = firstIsA ? defender : attacker
    const stateS = firstIsA ? stateB : stateA
    const bundleS = firstIsA ? bundleB : bundleA

    if (F.reanimate && F.unit.reanimation) {
      reanimate(stateF, rollExpr(parseExpr(F.unit.reanimation), rng), startF)
    }
    strike(F, stateF.models, S, stateS, bundleF, rng)
    if (stateS.models <= 0) return { winner: firstIsA ? 'attacker' : 'defender', round }
    strike(S, stateS.models, F, stateF, bundleS, rng)
    if (stateF.models <= 0) return { winner: firstIsA ? 'defender' : 'attacker', round }

    round += 1
    firstIsA = !firstIsA
    if (round > cap) return { winner: 'stalemate', round: cap }
  }
}

export const DEFAULT_CAP = 10

export interface ClashOptions {
  iterations?: number
  rng?: Rng
  cap?: number
}

export function simulateClash(attacker: Combatant, defender: Combatant, options: ClashOptions = {}): ClashResult {
  const iterations = options.iterations ?? DEFAULT_ITERATIONS
  const rng = options.rng ?? new SeededRng(0xc0ffee)
  const cap = options.cap ?? DEFAULT_CAP
  const bundleA = buildBundle(attacker.hooks)
  const bundleB = buildBundle(defender.hooks)
  const builder = new ClashResultBuilder()
  for (let i = 0; i < iterations; i++) {
    const { winner, round } = resolveClash(attacker, defender, bundleA, bundleB, cap, rng)
    builder.record(winner, round)
  }
  return builder.build(cap)
}
