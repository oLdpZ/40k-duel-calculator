import { describe, it, expect } from 'vitest'
import { loadUnit } from '../../src/data/loader'
import macrocytes from '../../src/data/factions/necrons/canoptek-macrocytes.json'
import overlordJson from '../../src/data/factions/necrons/overlord.json'
import voidDragonJson from '../../src/data/factions/necrons/ctan-void-dragon.json'

describe('loadUnit', () => {
  it('expands model count and normalizes AP magnitude', () => {
    const u = loadUnit(macrocytes)
    expect(u.name).toBe('Canoptek Macrocytes')
    expect(u.models).toHaveLength(5)
    expect(u.models[0]!.save).toBe(4)
    const gauss = u.weapons.find((w) => w.name === 'Gauss scalpel')!
    expect(gauss.ap).toBe(1) // magnitude of -1
    expect(gauss.skill).toBe(4)
    expect(gauss.keywords[0]!.name).toBe('LETHAL_HITS')
  })
  it('throws on missing name', () => {
    expect(() => loadUnit({ models: [], weapons: [], keywords: [] })).toThrow()
  })
})

describe('loadUnit keyword fields', () => {
  it('preserves Anti target+value and Devastating Wounds', () => {
    const u = loadUnit({
      name: 'X', models: [{ toughness: 4, save: '3+', wounds: 1, objectiveControl: 1 }],
      weapons: [{
        name: 'W', kind: 'melee', range: 'melee', attacks: '4', skill: '2+', strength: 8, ap: -3, damage: '2',
        keywords: [{ name: 'ANTI', target: 'VEHICLE', value: 2 }, { name: 'DEVASTATING_WOUNDS' }],
      }],
      keywords: ['CHARACTER'],
    })
    expect(u.weapons[0]!.keywords).toEqual([
      { name: 'ANTI', target: 'VEHICLE', value: 2 },
      { name: 'DEVASTATING_WOUNDS', value: undefined, target: undefined },
    ])
  })
})

describe('loadUnit reanimation', () => {
  it('propagates a reanimation dice expression when present', () => {
    const u = loadUnit({
      name: 'R', reanimation: 'D3',
      models: [{ toughness: 4, save: '3+', wounds: 2, objectiveControl: 1 }],
      weapons: [], keywords: ['NECRON'],
    })
    expect(u.reanimation).toBe('D3')
  })
  it('leaves reanimation undefined when absent', () => {
    const u = loadUnit({
      name: 'C', models: [{ toughness: 4, save: '3+', wounds: 2, objectiveControl: 1 }],
      weapons: [], keywords: ['CTAN'],
    })
    expect(u.reanimation).toBeUndefined()
  })
})

describe('Necron datasheet reanimation values', () => {
  it('Overlord has Reanimation Protocols', () => {
    expect(loadUnit(overlordJson).reanimation).toBeDefined()
  })
  it('C\'tan Void Dragon has no Reanimation Protocols', () => {
    expect(loadUnit(voidDragonJson).reanimation).toBeUndefined()
  })
})
