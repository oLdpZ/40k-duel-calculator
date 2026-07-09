import type { ModifierHooks } from '../engine/modifiers'
import type { WeaponKeyword } from '../domain/types'

export function sustainedHits(x: number): ModifierHooks {
  return {
    onHitRoll: (natural) =>
      natural === 6 ? { hits: 1 + x, autoWound: false } : { hits: 1, autoWound: false },
  }
}

export function lethalHits(): ModifierHooks {
  return {
    onHitRoll: (natural) =>
      natural === 6 ? { hits: 1, autoWound: true } : { hits: 1, autoWound: false },
  }
}

export function twinLinked(): ModifierHooks {
  return {
    onWoundTarget: (target) => Math.max(2, target - 1),
  }
}

export function hooksForWeapon(keywords: WeaponKeyword[]): ModifierHooks[] {
  const hooks: ModifierHooks[] = []
  for (const k of keywords) {
    if (k.name === 'SUSTAINED_HITS') hooks.push(sustainedHits(k.value ?? 1))
    else if (k.name === 'LETHAL_HITS') hooks.push(lethalHits())
    else if (k.name === 'TWIN_LINKED') hooks.push(twinLinked())
  }
  return hooks
}
