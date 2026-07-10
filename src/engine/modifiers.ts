import type { Unit, WeaponProfile, Model, DuelContext } from '../domain/types'

export interface RollContext {
  attacker: Unit
  weapon: WeaponProfile
  defender: Model
  defenderKeywords: string[]
  context: DuelContext
}

/** What one weapon's hit-roll resolves to: how many hits roll to wound normally,
 *  and how many auto-wound (skip the wound roll). */
export interface HitOutcome {
  normalHits: number
  autoWoundHits: number
}

/** A single modifier's contribution to a hit roll: extra normal hits it adds
 *  (e.g. Sustained Hits), and whether it makes the original hit auto-wound
 *  (e.g. Lethal Hits). */
export interface HitContribution {
  extraHits: number
  critAutoWound: boolean
}

export interface ModifierHooks {
  onHitRoll?(natural: number, ctx: RollContext): HitContribution
  onHitTarget?(target: number, ctx: RollContext): number
  onWoundTarget?(target: number, ctx: RollContext): number
  onSaveTarget?(target: number, ctx: RollContext): number
  onWoundCritTarget?(base: number, ctx: RollContext): number
  devastatingWounds?(ctx: RollContext): boolean
  rerollWound?(ctx: RollContext): boolean
}

export interface ModifierBundle {
  hitRoll(natural: number, ctx: RollContext): HitOutcome
  hitTarget(base: number, ctx: RollContext): number
  woundTarget(base: number, ctx: RollContext): number
  saveTarget(base: number, ctx: RollContext): number
  woundCritTarget(ctx: RollContext): number
  devastating(ctx: RollContext): boolean
  rerollWound(ctx: RollContext): boolean
}

export function buildBundle(hooks: ModifierHooks[]): ModifierBundle {
  return {
    hitRoll(natural, ctx) {
      // The base hit is normal unless some hook reports a crit-auto-wound for
      // this roll (e.g. Lethal Hits on a natural 6); extra hits contributed by
      // any hook (e.g. Sustained Hits) are always normal hits that must still
      // roll to wound, even when the base hit itself auto-wounds.
      let extraHits = 0
      let critAutoWound = false
      for (const h of hooks) {
        if (!h.onHitRoll) continue
        const c = h.onHitRoll(natural, ctx)
        extraHits += c.extraHits
        critAutoWound = critAutoWound || c.critAutoWound
      }
      return {
        normalHits: (critAutoWound ? 0 : 1) + extraHits,
        autoWoundHits: critAutoWound ? 1 : 0,
      }
    },
    hitTarget(base, ctx) {
      let t = base
      for (const h of hooks) if (h.onHitTarget) t = h.onHitTarget(t, ctx)
      // Core rule: cumulative hit-roll modifiers are capped at +/-1 total.
      const capped = Math.max(base - 1, Math.min(base + 1, t))
      // A hit roll never needs better than 2+ (an unmodified natural 6 always hits).
      return Math.max(2, capped)
    },
    woundTarget(base, ctx) {
      let t = base
      for (const h of hooks) if (h.onWoundTarget) t = h.onWoundTarget(t, ctx)
      return t
    },
    saveTarget(base, ctx) {
      let t = base
      for (const h of hooks) if (h.onSaveTarget) t = h.onSaveTarget(t, ctx)
      return t
    },
    woundCritTarget(ctx) {
      let t = 6
      for (const h of hooks) if (h.onWoundCritTarget) t = h.onWoundCritTarget(t, ctx)
      return Math.max(2, t)
    },
    devastating(ctx) {
      for (const h of hooks) if (h.devastatingWounds && h.devastatingWounds(ctx)) return true
      return false
    },
    rerollWound(ctx) {
      for (const h of hooks) if (h.rerollWound && h.rerollWound(ctx)) return true
      return false
    },
  }
}
