import type { ModifierHooks } from '../engine/modifiers'

export function benefitOfCover(): ModifierHooks {
  return {
    onSaveTarget: (target, ctx) => {
      if (ctx.context.defenderTerrain.obscured === 'none') return target
      const baseSave = ctx.defender.save
      const ap = ctx.weapon.ap
      // Core exception: models with a save of 3+ or better gain no benefit vs AP 0.
      if (baseSave <= 3 && ap === 0) return target
      return Math.max(2, target - 1)
    },
  }
}
