import { describe, it, expect } from 'vitest'
import { unitByKey } from '../src/ui/catalog'
import {
  buildContext,
  buildExtraHooks,
  activeWeapons,
  previewEngagement,
  runDuel,
  withModelCount,
  weaponKeywordHooks,
  keywordChipLabel,
} from '../src/ui/duel'
import { buildBundle } from '../src/engine/modifiers'
import type { RollContext } from '../src/engine/modifiers'
import { openField } from '../src/domain/types'
import type { Unit, WeaponProfile } from '../src/domain/types'

describe('buildContext', () => {
  it('maps terrain state onto the DuelContext', () => {
    const ctx = buildContext({ category: 'dense', obscured: 'partial', hiddenEligible: true, rangeTo: 20 })
    expect(ctx.defenderTerrain).toEqual({
      withinTerrainArea: 'dense',
      obscured: 'partial',
      hiddenEligible: true,
    })
    expect(ctx.rangeToTarget).toBe(20)
  })
})

describe('buildExtraHooks', () => {
  it('+1 to hit lowers the hit target by 1', () => {
    const [hook] = buildExtraHooks(true, false)
    expect(hook?.onHitTarget?.(4, {} as never)).toBe(3)
  })
  it('−1 to hit raises the hit target by 1', () => {
    const [hook] = buildExtraHooks(false, true)
    expect(hook?.onHitTarget?.(4, {} as never)).toBe(5)
  })
  it('no chips selected yields no hooks', () => {
    expect(buildExtraHooks(false, false)).toHaveLength(0)
  })
})

describe('activeWeapons', () => {
  it('filters by mode and enabled map', () => {
    const atk = unitByKey('macrocytes')
    const ranged = activeWeapons(atk, 'ranged', null)
    expect(ranged.map((w) => w.name)).toEqual(['Gauss scalpel', 'Tesla caster'])
    const oneOff = activeWeapons(atk, 'ranged', { 'Gauss scalpel': true, 'Tesla caster': false })
    expect(oneOff.map((w) => w.name)).toEqual(['Gauss scalpel'])
    const melee = activeWeapons(atk, 'melee', null)
    expect(melee.map((w) => w.name)).toEqual(['Claws'])
  })
})

describe('previewEngagement', () => {
  it('infantry in dense terrain has cover', () => {
    const def = unitByKey('defender')
    const ctx = buildContext({ category: 'dense', obscured: 'none', hiddenEligible: false, rangeTo: 12 })
    expect(previewEngagement(def, ctx)).toEqual({ visible: true, hasCover: true })
  })
  it('exposed terrain grants no cover', () => {
    const def = unitByKey('defender')
    const ctx = buildContext({ category: 'exposed', obscured: 'none', hiddenEligible: false, rangeTo: 12 })
    expect(previewEngagement(def, ctx)).toEqual({ visible: true, hasCover: false })
  })
})

describe('withModelCount', () => {
  it('resizes a unit to the requested model count, cloning the profile', () => {
    const atk = unitByKey('macrocytes')
    const six = withModelCount(atk, 6)
    expect(six.models).toHaveLength(6)
    expect(six.models[0]).toEqual(atk.models[0])
    expect(atk.models).toHaveLength(5) // original untouched
  })
  it('clamps to the [1,20] range', () => {
    const atk = unitByKey('macrocytes')
    expect(withModelCount(atk, 0).models).toHaveLength(1)
    expect(withModelCount(atk, 999).models).toHaveLength(20)
  })
  it('more attacker models deal more damage; defender count caps kills', () => {
    const atk = unitByKey('macrocytes')
    const def = unitByKey('defender')
    const ctx = buildContext({ category: 'exposed', obscured: 'none', hiddenEligible: false, rangeTo: 12 })
    const few = runDuel(withModelCount(atk, 2), 'ranged', null, withModelCount(def, 8), ctx, [])
    const many = runDuel(withModelCount(atk, 10), 'ranged', null, withModelCount(def, 8), ctx, [])
    if (few.kind === 'result' && many.kind === 'result') {
      expect(many.result.meanModelsKilled).toBeGreaterThan(few.result.meanModelsKilled)
      expect(many.result.killDistribution.length).toBeLessThanOrEqual(9) // 0..8 kills
    } else {
      throw new Error('expected results')
    }
  })
})

describe('runDuel', () => {
  it('returns invisible when the defender is fully obscured', () => {
    const atk = unitByKey('macrocytes')
    const def = unitByKey('defender')
    const ctx = buildContext({ category: 'exposed', obscured: 'full', hiddenEligible: false, rangeTo: 12 })
    expect(runDuel(atk, 'ranged', null, def, ctx, [])).toEqual({ kind: 'invisible' })
  })

  it('returns a DamageResult for a visible target', () => {
    const atk = unitByKey('macrocytes')
    const def = unitByKey('defender')
    const ctx = buildContext({ category: 'exposed', obscured: 'none', hiddenEligible: false, rangeTo: 12 })
    const out = runDuel(atk, 'ranged', null, def, ctx, [])
    expect(out.kind).toBe('result')
    if (out.kind === 'result') {
      expect(out.result.iterations).toBeGreaterThan(0)
      expect(out.result.meanModelsKilled).toBeGreaterThanOrEqual(0)
      expect(out.result.killDistribution.length).toBeGreaterThan(0)
    }
  })
})

describe('weaponKeywordHooks scopes Anti/Devastating per weapon', () => {
  const dev: WeaponProfile = { name: 'Dev', kind: 'melee', range: 'melee', attacks: '4', skill: 2, strength: 8, ap: 3, damage: '2', keywords: [{ name: 'DEVASTATING_WOUNDS' }, { name: 'ANTI', target: 'VEHICLE', value: 2 }] }
  const plain: WeaponProfile = { name: 'Plain', kind: 'melee', range: 'melee', attacks: '4', skill: 3, strength: 4, ap: 0, damage: '1', keywords: [] }
  const bundle = buildBundle(weaponKeywordHooks([dev, plain]))
  const ctxFor = (w: WeaponProfile): RollContext => ({ weapon: w, defenderKeywords: ['VEHICLE'] } as unknown as RollContext)

  it('applies to the Dev weapon but not the plain one', () => {
    expect(bundle.devastating(ctxFor(dev))).toBe(true)
    expect(bundle.woundCritTarget(ctxFor(dev))).toBe(2)
    expect(bundle.devastating(ctxFor(plain))).toBe(false)
    expect(bundle.woundCritTarget(ctxFor(plain))).toBe(6)
  })
})

describe('new Necron datasheets', () => {
  it('Void Dragon spear has Anti-Vehicle; Overlord warscythe has Devastating Wounds', () => {
    const vd = unitByKey('voidDragon')
    const spear = vd.weapons.find((w) => w.name.startsWith('Spear'))!
    expect(spear.keywords).toContainEqual({ name: 'ANTI', target: 'VEHICLE', value: 2 })
    const ovl = unitByKey('overlord')
    expect(ovl.weapons[0]!.keywords).toContainEqual({ name: 'DEVASTATING_WOUNDS', value: undefined, target: undefined })
  })
})

describe('keywordChipLabel', () => {
  it('formats each keyword', () => {
    expect(keywordChipLabel({ name: 'LETHAL_HITS' })).toBe('LETHAL')
    expect(keywordChipLabel({ name: 'SUSTAINED_HITS', value: 2 })).toBe('SUSTAINED 2')
    expect(keywordChipLabel({ name: 'TWIN_LINKED' })).toBe('TWIN-LINKED')
    expect(keywordChipLabel({ name: 'ANTI', target: 'VEHICLE', value: 2 })).toBe('ANTI-VEHICLE 2+')
    expect(keywordChipLabel({ name: 'DEVASTATING_WOUNDS' })).toBe('DEV WOUNDS')
  })
})

const gun2: WeaponProfile = {
  name: 'Gun', kind: 'ranged', range: 24, attacks: '10', skill: 3, strength: 4, ap: 0, damage: '1', keywords: [],
}
const atk: Unit = { name: 'A', models: [{ toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }], weapons: [gun2], keywords: [] }
const necronDef: Unit = {
  name: 'D', models: Array.from({ length: 5 }, () => ({ toughness: 3, save: 5, wounds: 1, objectiveControl: 1 })),
  weapons: [], keywords: ['NECRON'], reanimation: 'D3',
}

describe('runDuel reanimation flag', () => {
  it('net kills < gross kills for a reanimating defender', () => {
    const gross = runDuel(atk, 'ranged', null, necronDef, openField(), [], false)
    const net = runDuel(atk, 'ranged', null, necronDef, openField(), [], true)
    if (gross.kind !== 'result' || net.kind !== 'result') throw new Error('expected results')
    expect(net.result.meanModelsKilled).toBeLessThan(gross.result.meanModelsKilled)
  })
  it('flag is inert when the defender has no reanimation field', () => {
    const plain: Unit = { ...necronDef, reanimation: undefined }
    const off = runDuel(atk, 'ranged', null, plain, openField(), [], false)
    const on = runDuel(atk, 'ranged', null, plain, openField(), [], true)
    if (off.kind !== 'result' || on.kind !== 'result') throw new Error('expected results')
    expect(on.result.meanModelsKilled).toBe(off.result.meanModelsKilled)
  })
})
