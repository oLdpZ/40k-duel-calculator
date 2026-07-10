import { parseSkill } from '../domain/types'
import type { Unit, Model, WeaponProfile, WeaponKeyword } from '../domain/types'

function req<T>(value: T | undefined, field: string): T {
  if (value === undefined || value === null) throw new Error(`Missing field: ${field}`)
  return value
}

export function loadUnit(json: unknown): Unit {
  const raw = json as Record<string, any>
  const name = req(raw.name, 'name') as string

  const models: Model[] = []
  for (const rm of req(raw.models, 'models') as any[]) {
    const model: Model = {
      toughness: req(rm.toughness, 'model.toughness'),
      save: parseSkill(String(req(rm.save, 'model.save'))),
      wounds: req(rm.wounds, 'model.wounds'),
      objectiveControl: req(rm.objectiveControl, 'model.objectiveControl'),
    }
    if (rm.invuln !== undefined) model.invuln = parseSkill(String(rm.invuln))
    if (rm.feelNoPain !== undefined) model.feelNoPain = parseSkill(String(rm.feelNoPain))
    const count = rm.count ?? 1
    for (let i = 0; i < count; i++) models.push({ ...model })
  }

  const weapons: WeaponProfile[] = (req(raw.weapons, 'weapons') as any[]).map((rw) => {
    const keywords: WeaponKeyword[] = (rw.keywords ?? []).map((k: any) => ({ name: k.name, value: k.value, target: k.target }))
    const w: WeaponProfile = {
      name: req(rw.name, 'weapon.name'),
      kind: req(rw.kind, 'weapon.kind'),
      range: rw.range === 'melee' ? 'melee' : Number(req(rw.range, 'weapon.range')),
      attacks: String(req(rw.attacks, 'weapon.attacks')),
      skill: parseSkill(String(req(rw.skill, 'weapon.skill'))),
      strength: req(rw.strength, 'weapon.strength'),
      ap: Math.abs(Number(rw.ap ?? 0)),
      damage: String(req(rw.damage, 'weapon.damage')),
      keywords,
    }
    return w
  })

  return { name, models, weapons, keywords: (raw.keywords ?? []) as string[], reanimation: raw.reanimation }
}
