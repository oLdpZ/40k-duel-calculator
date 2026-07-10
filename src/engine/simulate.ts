import { Rng, SeededRng, parseExpr, rollExpr } from '../domain/dice'
import type { Unit, WeaponProfile, DuelContext } from '../domain/types'
import { buildBundle, ModifierHooks } from './modifiers'
import { resolveWeaponAttacks, reanimate, DefenderState } from './sequence'
import { DamageResultBuilder, DamageResult } from './result'

export const DEFAULT_ITERATIONS = 50000

export interface SimulateOptions {
  iterations?: number
  rng?: Rng
  reanimation?: boolean
}

export function simulate(
  attacker: Unit,
  weapons: WeaponProfile[],
  defender: Unit,
  context: DuelContext,
  hooks: ModifierHooks[],
  options: SimulateOptions = {},
): DamageResult {
  const iterations = options.iterations ?? DEFAULT_ITERATIONS
  const rng = options.rng ?? new SeededRng(0xC0FFEE)
  const bundle = buildBundle(hooks)
  const builder = new DamageResultBuilder()
  const defenderModel = defender.models[0]
  if (!defenderModel) throw new Error('Defender has no models')
  const defenderCount = defender.models.length
  const attackerModelCount = attacker.models.length || 1

  for (let i = 0; i < iterations; i++) {
    const state: DefenderState = {
      models: defenderCount,
      woundsOnCurrent: 0,
      modelWounds: defenderModel.wounds,
      killed: 0,
      woundsDealt: 0,
    }
    for (let m = 0; m < attackerModelCount; m++) {
      for (const weapon of weapons) {
        if (state.models <= 0) break
        resolveWeaponAttacks(attacker, weapon, defenderModel, defender.keywords, state, bundle, context, rng)
      }
    }
    if (options.reanimation && defender.reanimation) {
      reanimate(state, rollExpr(parseExpr(defender.reanimation), rng), defenderCount)
    }
    builder.record(state.killed, state.woundsDealt)
  }
  return builder.build(defenderCount)
}
