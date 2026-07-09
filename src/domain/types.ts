export type WeaponKeywordName = 'SUSTAINED_HITS' | 'LETHAL_HITS' | 'TWIN_LINKED'

export interface WeaponKeyword {
  name: WeaponKeywordName
  value?: number
}

export interface WeaponProfile {
  name: string
  kind: 'ranged' | 'melee'
  range: number | 'melee'
  attacks: string // dice expression, e.g. "1", "D6+2"
  skill: number // BS for ranged, WS for melee, as N (4 means 4+); 7 = cannot hit
  strength: number
  ap: number // stored as a non-negative magnitude; AP -1 => ap: 1
  damage: string // dice expression
  keywords: WeaponKeyword[]
}

export interface Model {
  toughness: number
  save: number // armour save as N (4 means 4+)
  invuln?: number // invulnerable save as N, if any
  wounds: number
  feelNoPain?: number // FNP as N (e.g. 5 means 5+), if any
  objectiveControl: number
}

export interface Unit {
  name: string
  models: Model[]
  weapons: WeaponProfile[]
  keywords: string[]
}

export interface TerrainState {
  cover: boolean
}

export interface DuelContext {
  attackerTerrain: TerrainState
  defenderTerrain: TerrainState
  extraModifiers?: string[]
}

export function parseSkill(s: string): number {
  if (s.trim().toUpperCase() === 'N/A') return 7
  const m = /^(\d)\+?$/.exec(s.trim())
  if (!m) throw new Error(`Invalid skill: "${s}"`)
  return Number(m[1])
}
