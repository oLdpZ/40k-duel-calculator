import type { ModifierHooks } from '../engine/modifiers'
import type { WeaponKeyword } from '../domain/types'

export function sustainedHits(x: number): ModifierHooks {
  return {
    onHitRoll: (natural) =>
      natural === 6 ? { extraHits: x, critAutoWound: false } : { extraHits: 0, critAutoWound: false },
  }
}

export function lethalHits(): ModifierHooks {
  return {
    onHitRoll: (natural) =>
      natural === 6 ? { extraHits: 0, critAutoWound: true } : { extraHits: 0, critAutoWound: false },
  }
}

export function twinLinked(): ModifierHooks {
  // 11e Twin-linked: re-roll the wound roll (modelled as re-rolling a failed one).
  return {
    rerollWound: () => true,
  }
}

export function anti(target: string, n: number): ModifierHooks {
  const T = target.toUpperCase()
  return {
    onWoundCritTarget: (base, ctx) =>
      ctx.defenderKeywords.some((k) => k.toUpperCase() === T) ? Math.min(base, n) : base,
  }
}

export function devastatingWounds(): ModifierHooks {
  return { devastatingWounds: () => true }
}

export function hooksForWeapon(keywords: WeaponKeyword[]): ModifierHooks[] {
  const hooks: ModifierHooks[] = []
  for (const k of keywords) {
    if (k.name === 'SUSTAINED_HITS') hooks.push(sustainedHits(k.value ?? 1))
    else if (k.name === 'LETHAL_HITS') hooks.push(lethalHits())
    else if (k.name === 'TWIN_LINKED') hooks.push(twinLinked())
    else if (k.name === 'ANTI') hooks.push(anti(k.target ?? '', k.value ?? 6))
    else if (k.name === 'DEVASTATING_WOUNDS') hooks.push(devastatingWounds())
  }
  return hooks
}
