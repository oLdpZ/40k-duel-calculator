import type { TerrainCategory } from '../domain/types'

export interface TerrainFeature {
  name: string
  category: TerrainCategory
}

const VALID: TerrainCategory[] = ['exposed', 'light', 'dense']

export function loadTerrainCatalog(json: unknown): TerrainFeature[] {
  if (!Array.isArray(json)) throw new Error('Terrain catalog must be an array')
  return json.map((raw) => {
    const r = raw as Record<string, unknown>
    const name = r.name
    const category = r.category
    if (typeof name !== 'string') throw new Error('Terrain feature missing name')
    if (typeof category !== 'string' || !VALID.includes(category as TerrainCategory)) {
      throw new Error(`Invalid terrain category: ${String(category)}`)
    }
    return { name, category: category as TerrainCategory }
  })
}
