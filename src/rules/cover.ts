import type { ModifierHooks } from '../engine/modifiers'

/**
 * 11th-edition Benefit of Cover (core rule 13.08): worsen the attack's BS by 1,
 * i.e. add 1 to the hit target. This is a HIT modifier, not a save modifier
 * (that was 10th edition). Include this hook only when the engagement resolver
 * determines the defender has the benefit of cover. The +/-1 cap in
 * buildBundle.hitTarget prevents it stacking beyond the rules limit.
 */
export function benefitOfCover(): ModifierHooks {
  return {
    onHitTarget: (target) => target + 1,
  }
}
