import type { Unit, DuelContext } from '../domain/types'

export interface Engagement {
  visible: boolean
  hasCover: boolean
}

const COVER_KEYWORDS = ['INFANTRY', 'BEASTS', 'SWARM']

export function resolveEngagement(defender: Unit, context: DuelContext): Engagement {
  const sit = context.defenderTerrain
  const range = context.rangeToTarget ?? 0
  const coverEligibleKeyword = defender.keywords.some((k) => COVER_KEYWORDS.includes(k.toUpperCase()))

  let visible = true
  if (sit.obscured === 'full') visible = false // Obscuring 13.10 / Solid 13.11
  if (sit.hiddenEligible && range > 15) visible = false // Hidden 13.09

  // Exposed terrain (craters/debris) grants NO cover; only Light and Dense do (13.03-13.05).
  const grantsCover = sit.withinTerrainArea === 'light' || sit.withinTerrainArea === 'dense'

  let hasCover = false
  if (coverEligibleKeyword && grantsCover) hasCover = true // 13.08 trigger A
  if (sit.obscured !== 'none') hasCover = true // 13.08 trigger B (not fully visible)

  return { visible, hasCover }
}
