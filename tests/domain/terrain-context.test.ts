import { describe, it, expect } from 'vitest'
import { openField } from '../../src/domain/types'

describe('openField', () => {
  it('is an open-ground context: no terrain, no obscuring, not hidden', () => {
    expect(openField()).toEqual({ defenderTerrain: { obscured: 'none', hiddenEligible: false } })
  })
})
