import { describe, it, expect } from 'vitest'
import { simulateEngagement, NotEngageableError } from '../../src/engine/engagement'
import { loadUnit } from '../../src/data/loader'
import { openField } from '../../src/domain/types'
import { SeededRng } from '../../src/domain/dice'
import macrocytes from '../../src/data/factions/necrons/canoptek-macrocytes.json'
import type { DuelContext } from '../../src/domain/types'

const attacker = loadUnit(macrocytes)
const defender = loadUnit(macrocytes) // Macrocytes have BEASTS keyword -> cover-eligible
const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!

describe('terrain-aware engagement', () => {
  it('a defender in a light terrain area takes fewer kills than in the open (cover = -1 to hit)', () => {
    const inTerrain: DuelContext = { defenderTerrain: { obscured: 'none', hiddenEligible: false, withinTerrainArea: 'light' } }
    const rOpen = simulateEngagement(attacker, [tesla], defender, openField(), [], { iterations: 20000, rng: new SeededRng(7) })
    const rCover = simulateEngagement(attacker, [tesla], defender, inTerrain, [], { iterations: 20000, rng: new SeededRng(7) })
    expect(rCover.meanModelsKilled).toBeLessThan(rOpen.meanModelsKilled)
  })
  it('a fully obscured defender cannot be engaged', () => {
    const obscured: DuelContext = { defenderTerrain: { obscured: 'full', hiddenEligible: false } }
    expect(() => simulateEngagement(attacker, [tesla], defender, obscured, [], { iterations: 100, rng: new SeededRng(1) })).toThrow(NotEngageableError)
  })
  it('a hidden defender beyond 15" cannot be engaged', () => {
    const hidden: DuelContext = { defenderTerrain: { obscured: 'none', hiddenEligible: true }, rangeToTarget: 20 }
    expect(() => simulateEngagement(attacker, [tesla], defender, hidden, [], { iterations: 100, rng: new SeededRng(1) })).toThrow(NotEngageableError)
  })
})
