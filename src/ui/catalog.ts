import type { Unit } from '../domain/types'
import { loadUnit } from '../data/loader'
import macrocytesJson from '../data/factions/necrons/canoptek-macrocytes.json'
import crawlersJson from '../data/factions/necrons/canoptek-tomb-crawlers.json'
import voidDragonJson from '../data/factions/necrons/ctan-void-dragon.json'
import overlordJson from '../data/factions/necrons/overlord.json'
import genericJson from '../data/factions/generic/infantry.json'

export interface CatalogEntry {
  key: string
  unit: Unit
}

/** The units selectable in the UI, keyed for the dropdowns. Both the attacker
 *  and defender pickers draw from this same list (as in the approved design). */
export const CATALOG: CatalogEntry[] = [
  { key: 'macrocytes', unit: loadUnit(macrocytesJson) },
  { key: 'crawlers', unit: loadUnit(crawlersJson) },
  { key: 'voidDragon', unit: loadUnit(voidDragonJson) },
  { key: 'overlord', unit: loadUnit(overlordJson) },
  { key: 'defender', unit: loadUnit(genericJson) },
]

const BY_KEY: Record<string, Unit> = Object.fromEntries(
  CATALOG.map((e) => [e.key, e.unit]),
)

export function unitByKey(key: string): Unit {
  const u = BY_KEY[key]
  if (!u) throw new Error(`Unknown unit key: ${key}`)
  return u
}

export const UNIT_OPTIONS = CATALOG.map((e) => ({ key: e.key, name: e.unit.name }))
