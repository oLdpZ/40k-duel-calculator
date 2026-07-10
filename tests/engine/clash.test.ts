import { describe, it, expect } from 'vitest'
import { resolveClash, type Combatant } from '../../src/engine/clash'
import { buildBundle } from '../../src/engine/modifiers'
import { openField } from '../../src/domain/types'
import type { Rng } from '../../src/domain/dice'
import type { Unit, WeaponProfile } from '../../src/domain/types'

// rng that always rolls 4: hits on 2+/3+/4+, wounds when target <= 4, fails saves worse than 4+
const alwaysHits = (): Rng => ({ nextInt: () => 4 })

function melee(overrides: Partial<WeaponProfile> = {}): WeaponProfile {
  return { name: 'Blade', kind: 'melee', range: 'melee', attacks: '10', skill: 2, strength: 8, ap: 0, damage: '3', keywords: [], ...overrides }
}
function unit(models: number, w: Partial<{ toughness: number; save: number; wounds: number }> = {}, weapons: WeaponProfile[] = [melee()], keywords: string[] = []): Unit {
  const m = { toughness: w.toughness ?? 3, save: w.save ?? 6, wounds: w.wounds ?? 1, objectiveControl: 1 }
  return { name: 'U', models: Array.from({ length: models }, () => ({ ...m })), weapons, keywords }
}
function combatant(u: Unit, reanimate = false): Combatant {
  return { unit: u, weapons: u.weapons.filter((w) => w.kind === 'melee'), hooks: [], reanimate }
}

describe('resolveClash', () => {
  it('a one-shotting attacker wins at round 1 and the defender never strikes back', () => {
    // Attacker: 5 models x 10 S8 AP0 D3 attacks obliterate a single W1 model.
    // Defender COULD one-shot the attacker if it struck — but it is wiped first.
    const atk = combatant(unit(5))
    const def = combatant(unit(1, { toughness: 3, save: 6, wounds: 1 }, [melee({ attacks: '50', strength: 8, damage: '3' })]))
    const bundle = buildBundle([])
    const out = resolveClash(atk, def, bundle, bundle, 10, alwaysHits())
    expect(out).toEqual({ winner: 'attacker', round: 1 })
  })

  it('two units that cannot wound each other stalemate at the cap', () => {
    // S1 vs T10 => wound target 6 and strength*2 <= toughness, never wounds regardless of roll.
    const weak = () => combatant(unit(3, { toughness: 10, save: 2, wounds: 3 }, [melee({ attacks: '5', strength: 1, damage: '1' })]))
    const bundle = buildBundle([])
    const out = resolveClash(weak(), weak(), bundle, bundle, 5, alwaysHits())
    expect(out).toEqual({ winner: 'stalemate', round: 5 })
  })

  it('respects a small cap', () => {
    const weak = () => combatant(unit(3, { toughness: 10, save: 2, wounds: 3 }, [melee({ attacks: '5', strength: 1 })]))
    const bundle = buildBundle([])
    const out = resolveClash(weak(), weak(), bundle, bundle, 2, alwaysHits())
    expect(out).toEqual({ winner: 'stalemate', round: 2 })
  })

  it('first-strike decides a mutual-one-shot: attacker wins round 1', () => {
    // Both are fragile W1 and each strike wipes the other; attacker strikes first.
    const atk = combatant(unit(3, { toughness: 3, save: 6, wounds: 1 }, [melee({ attacks: '20', strength: 8, damage: '1' })]))
    const def = combatant(unit(3, { toughness: 3, save: 6, wounds: 1 }, [melee({ attacks: '20', strength: 8, damage: '1' })]))
    const bundle = buildBundle([])
    const out = resolveClash(atk, def, bundle, bundle, 10, alwaysHits())
    expect(out).toEqual({ winner: 'attacker', round: 1 })
  })
})
