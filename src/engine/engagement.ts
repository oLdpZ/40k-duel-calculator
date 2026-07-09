import type { Unit, WeaponProfile, DuelContext } from '../domain/types'
import type { ModifierHooks } from './modifiers'
import { simulate, SimulateOptions } from './simulate'
import type { DamageResult } from './result'
import { resolveEngagement } from '../rules/terrain'
import { benefitOfCover } from '../rules/cover'

export class NotEngageableError extends Error {
  constructor(message = 'Defender is not visible (cannot be targeted)') {
    super(message)
    this.name = 'NotEngageableError'
  }
}

/** Terrain-aware duel: resolves visibility+cover, then runs the Monte Carlo. */
export function simulateEngagement(
  attacker: Unit,
  weapons: WeaponProfile[],
  defender: Unit,
  context: DuelContext,
  baseHooks: ModifierHooks[],
  options?: SimulateOptions,
): DamageResult {
  const engagement = resolveEngagement(defender, context)
  if (!engagement.visible) throw new NotEngageableError()
  const hooks = engagement.hasCover ? [...baseHooks, benefitOfCover()] : baseHooks
  return simulate(attacker, weapons, defender, context, hooks, options)
}
