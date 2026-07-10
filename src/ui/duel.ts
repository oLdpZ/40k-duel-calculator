import type { Unit, DuelContext, TerrainCategory, WeaponProfile, WeaponKeyword } from '../domain/types'
import type { ModifierHooks, HitContribution } from '../engine/modifiers'
import { simulateEngagement, NotEngageableError } from '../engine/engagement'
import { hooksForWeapon } from '../rules/keywords'
import { resolveEngagement } from '../rules/terrain'
import type { DamageResult } from '../engine/result'
import { simulateClash, type Combatant } from '../engine/clash'
import type { ClashResult } from '../engine/clashResult'

const NO_HIT: HitContribution = { extraHits: 0, critAutoWound: false }

/**
 * A unit fires several weapons in ONE simulate() call, but the engine applies a
 * single global modifier bundle to every weapon. So a weapon's own keyword hooks
 * (Lethal/Sustained/Twin-linked) must be scoped to that weapon — otherwise, e.g.,
 * the Tesla caster's Sustained Hits would leak onto the Gauss scalpel. We key on
 * ctx.weapon identity (the same object the engine passes back in RollContext).
 */
export function weaponKeywordHooks(weapons: WeaponProfile[]): ModifierHooks[] {
  const out: ModifierHooks[] = []
  for (const w of weapons) {
    for (const h of hooksForWeapon(w.keywords)) {
      out.push({
        onHitRoll: h.onHitRoll ? (n, ctx) => (ctx.weapon === w ? h.onHitRoll!(n, ctx) : NO_HIT) : undefined,
        onHitTarget: h.onHitTarget ? (t, ctx) => (ctx.weapon === w ? h.onHitTarget!(t, ctx) : t) : undefined,
        onWoundTarget: h.onWoundTarget ? (t, ctx) => (ctx.weapon === w ? h.onWoundTarget!(t, ctx) : t) : undefined,
        onSaveTarget: h.onSaveTarget ? (t, ctx) => (ctx.weapon === w ? h.onSaveTarget!(t, ctx) : t) : undefined,
        onWoundCritTarget: h.onWoundCritTarget ? (t, ctx) => (ctx.weapon === w ? h.onWoundCritTarget!(t, ctx) : t) : undefined,
        devastatingWounds: h.devastatingWounds ? (ctx) => (ctx.weapon === w ? h.devastatingWounds!(ctx) : false) : undefined,
        rerollWound: h.rerollWound ? (ctx) => (ctx.weapon === w ? h.rerollWound!(ctx) : false) : undefined,
      })
    }
  }
  return out
}

export type Obscured = 'none' | 'partial' | 'full'
export type Mode = 'ranged' | 'melee'

export interface TerrainState {
  category: TerrainCategory
  obscured: Obscured
  hiddenEligible: boolean
  rangeTo: number
}

/** Map the UI terrain controls onto the engine's DuelContext. */
export function buildContext(t: TerrainState): DuelContext {
  return {
    defenderTerrain: {
      withinTerrainArea: t.category,
      obscured: t.obscured,
      hiddenEligible: t.hiddenEligible,
    },
    rangeToTarget: t.rangeTo,
  }
}

/**
 * Extra ±1-to-hit modifiers from the UI chips, as onHitTarget hooks.
 * +1 to hit = improve BS/WS = lower the target by 1; −1 to hit = raise it by 1.
 * The engine caps cumulative hit modifiers at ±1, so these compose safely with
 * the automatic Benefit of Cover hook added inside simulateEngagement.
 */
export function buildExtraHooks(plus: boolean, minus: boolean): ModifierHooks[] {
  const hooks: ModifierHooks[] = []
  if (plus) hooks.push({ onHitTarget: (target) => target - 1 })
  if (minus) hooks.push({ onHitTarget: (target) => target + 1 })
  return hooks
}

export const MIN_MODELS = 1
export const MAX_MODELS = 20

/**
 * Return a copy of the unit resized to `count` models. The pilot units are
 * single-profile, so we clone the first model profile; a future mixed-profile
 * unit would need a richer resize (kept out of scope for v1).
 */
export function withModelCount(unit: Unit, count: number): Unit {
  const base = unit.models[0]
  if (!base) return unit
  const n = Math.max(MIN_MODELS, Math.min(MAX_MODELS, Math.floor(count)))
  return { ...unit, models: Array.from({ length: n }, () => ({ ...base })) }
}

/** The weapons of the chosen mode that are currently enabled. */
export function activeWeapons(
  attacker: Unit,
  mode: Mode,
  enabled: Record<string, boolean> | null,
): WeaponProfile[] {
  return attacker.weapons.filter(
    (w) => w.kind === mode && (enabled === null || enabled[w.name]),
  )
}

/** Whether the defender benefits from cover / is visible, for the setup hint. */
export function previewEngagement(defender: Unit, context: DuelContext) {
  return resolveEngagement(defender, context)
}

export type DuelOutcome =
  | { kind: 'invisible' }
  | { kind: 'result'; result: DamageResult }

export function runDuel(
  attacker: Unit,
  mode: Mode,
  enabled: Record<string, boolean> | null,
  defender: Unit,
  context: DuelContext,
  extraHooks: ModifierHooks[],
  reanimation = false,
): DuelOutcome {
  const weapons = activeWeapons(attacker, mode, enabled)
  const hooks = [...weaponKeywordHooks(weapons), ...extraHooks]
  try {
    const result = simulateEngagement(attacker, weapons, defender, context, hooks, { reanimation })
    return { kind: 'result', result }
  } catch (e) {
    if (e instanceof NotEngageableError) return { kind: 'invisible' }
    throw e
  }
}

export function keywordChipLabel(k: WeaponKeyword): string {
  switch (k.name) {
    case 'LETHAL_HITS': return 'LETHAL'
    case 'SUSTAINED_HITS': return `SUSTAINED${k.value ? ' ' + k.value : ''}`
    case 'TWIN_LINKED': return 'TWIN-LINKED'
    case 'ANTI': return `ANTI-${(k.target ?? '').toUpperCase()} ${k.value ?? 6}+`
    case 'DEVASTATING_WOUNDS': return 'DEV WOUNDS'
    default: return k.name
  }
}

/** Fight-to-the-death melee clash between two units, using all their melee
 *  weapons. Reanimation applies per side (each reanimates on its own rounds). */
export function runClash(
  attacker: Unit,
  defender: Unit,
  reanimateAttacker: boolean,
  reanimateDefender: boolean,
): ClashResult {
  const weaponsA = activeWeapons(attacker, 'melee', null)
  const weaponsB = activeWeapons(defender, 'melee', null)
  const A: Combatant = { unit: attacker, weapons: weaponsA, hooks: weaponKeywordHooks(weaponsA), reanimate: reanimateAttacker }
  const B: Combatant = { unit: defender, weapons: weaponsB, hooks: weaponKeywordHooks(weaponsB), reanimate: reanimateDefender }
  return simulateClash(A, B)
}
