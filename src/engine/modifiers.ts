import type { Unit, WeaponProfile, Model, DuelContext } from '../domain/types'

export interface RollContext {
  attacker: Unit
  weapon: WeaponProfile
  defender: Model
  context: DuelContext
}

export interface HitOutcome {
  hits: number
  autoWound: boolean
}

export interface ModifierHooks {
  onHitRoll?(natural: number, ctx: RollContext): HitOutcome
  onWoundTarget?(target: number, ctx: RollContext): number
  onSaveTarget?(target: number, ctx: RollContext): number
}

export interface ModifierBundle {
  hitRoll(natural: number, ctx: RollContext): HitOutcome
  woundTarget(base: number, ctx: RollContext): number
  saveTarget(base: number, ctx: RollContext): number
}

export function buildBundle(hooks: ModifierHooks[]): ModifierBundle {
  return {
    hitRoll(natural, ctx) {
      let hits = 1
      let autoWound = false
      for (const h of hooks) {
        if (!h.onHitRoll) continue
        const out = h.onHitRoll(natural, ctx)
        // A hook reports the total hits it would produce for this roll;
        // take the max extra over the default single hit, and OR the flags.
        hits = Math.max(hits, out.hits)
        autoWound = autoWound || out.autoWound
      }
      return { hits, autoWound }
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
  }
}
