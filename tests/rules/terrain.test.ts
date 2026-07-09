import { describe, it, expect } from 'vitest'
import { resolveEngagement } from '../../src/rules/terrain'
import type { Unit, DuelContext } from '../../src/domain/types'

function unit(keywords: string[]): Unit {
  return { name: 'D', models: [{ toughness: 4, save: 4, wounds: 1, objectiveControl: 1 }], weapons: [], keywords }
}
function ctx(over: Partial<DuelContext['defenderTerrain']>, rangeToTarget?: number): DuelContext {
  return { defenderTerrain: { obscured: 'none', hiddenEligible: false, ...over }, rangeToTarget }
}

describe('resolveEngagement', () => {
  it('open ground: visible, no cover', () => {
    expect(resolveEngagement(unit(['INFANTRY']), ctx({}))).toEqual({ visible: true, hasCover: false })
  })
  it('infantry within a terrain area gets cover (13.08 trigger A)', () => {
    expect(resolveEngagement(unit(['INFANTRY']), ctx({ withinTerrainArea: 'light' }))).toEqual({ visible: true, hasCover: true })
  })
  it('a vehicle within a terrain area does NOT get trigger-A cover', () => {
    expect(resolveEngagement(unit(['VEHICLE']), ctx({ withinTerrainArea: 'light' }))).toEqual({ visible: true, hasCover: false })
  })
  it('infantry in EXPOSED terrain gets NO cover (only light/dense grant cover)', () => {
    expect(resolveEngagement(unit(['INFANTRY']), ctx({ withinTerrainArea: 'exposed' }))).toEqual({ visible: true, hasCover: false })
  })
  it('infantry within a DENSE terrain area gets cover', () => {
    expect(resolveEngagement(unit(['INFANTRY']), ctx({ withinTerrainArea: 'dense' }))).toEqual({ visible: true, hasCover: true })
  })
  it('partial obscuring gives cover but stays visible (13.08 trigger B)', () => {
    expect(resolveEngagement(unit(['VEHICLE']), ctx({ obscured: 'partial' }))).toEqual({ visible: true, hasCover: true })
  })
  it('full obscuring: not visible', () => {
    expect(resolveEngagement(unit(['VEHICLE']), ctx({ obscured: 'full' })).visible).toBe(false)
  })
  it('hidden infantry is invisible beyond 15" but visible within', () => {
    expect(resolveEngagement(unit(['INFANTRY']), ctx({ hiddenEligible: true }, 20)).visible).toBe(false)
    expect(resolveEngagement(unit(['INFANTRY']), ctx({ hiddenEligible: true }, 10)).visible).toBe(true)
  })
})
