import { describe, it, expect } from 'vitest'
import { loadTerrainCatalog } from '../../src/data/terrainLoader'
import catalog from '../../src/data/terrain.json'

describe('loadTerrainCatalog', () => {
  it('loads features with valid categories', () => {
    const feats = loadTerrainCatalog(catalog)
    expect(feats.find((f) => f.name === 'Ruins')!.category).toBe('dense')
    expect(feats.find((f) => f.name === 'Crater')!.category).toBe('exposed')
  })
  it('throws on an invalid category', () => {
    expect(() => loadTerrainCatalog([{ name: 'X', category: 'bogus' }])).toThrow()
  })
})
