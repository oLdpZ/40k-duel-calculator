import { describe, it, expect } from 'vitest'
import { loadUnit } from '../../src/data/loader'
import { simulate } from '../../src/engine/simulate'
import { hooksForWeapon } from '../../src/rules/keywords'
import { benefitOfCover } from '../../src/rules/cover'
import { SeededRng } from '../../src/domain/dice'
import macrocytes from '../../src/data/factions/necrons/canoptek-macrocytes.json'
import crawlers from '../../src/data/factions/necrons/canoptek-tomb-crawlers.json'
import type { DuelContext } from '../../src/domain/types'

describe('Necron duel end-to-end', () => {
  it('Macrocytes tesla casters into their own kind produce a sane, in-range result', () => {
    const attacker = loadUnit(macrocytes)
    const defender = loadUnit(macrocytes) // 5x T3 W1 Sv4+
    const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!
    const context: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }
    const r = simulate(attacker, [tesla], defender, context, hooksForWeapon(tesla.keywords), {
      iterations: 20000, rng: new SeededRng(2026),
    })
    // 5 attackers x 1 shot, BS4+, S5 vs T3 (=3+ to wound), Sv4+ AP0. Sanity bounds only.
    expect(r.meanModelsKilled).toBeGreaterThan(0)
    expect(r.meanModelsKilled).toBeLessThan(5)
    expect(r.pAtLeast(1)).toBeGreaterThan(0.3)
  })

  it('cover reduces expected kills', () => {
    const attacker = loadUnit(macrocytes)
    const defender = loadUnit(macrocytes)
    const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!
    const hooks = [...hooksForWeapon(tesla.keywords), benefitOfCover()]
    const open: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }
    const inCover: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: true } }
    const rOpen = simulate(attacker, [tesla], defender, open, hooks, { iterations: 20000, rng: new SeededRng(11) })
    const rCover = simulate(attacker, [tesla], defender, inCover, hooks, { iterations: 20000, rng: new SeededRng(11) })
    expect(rCover.meanModelsKilled).toBeLessThan(rOpen.meanModelsKilled)
  })

  it('crawler defender (T4 Sv3+ 3W) takes far fewer casualties than the swarm', () => {
    const attacker = loadUnit(macrocytes)
    const swarmDef = loadUnit(macrocytes)
    const crawlerDef = loadUnit(crawlers)
    const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!
    const ctx: DuelContext = { attackerTerrain: { cover: false }, defenderTerrain: { cover: false } }
    const hooks = hooksForWeapon(tesla.keywords)
    const vsSwarm = simulate(attacker, [tesla], swarmDef, ctx, hooks, { iterations: 20000, rng: new SeededRng(5) })
    const vsCrawler = simulate(attacker, [tesla], crawlerDef, ctx, hooks, { iterations: 20000, rng: new SeededRng(5) })
    expect(vsCrawler.meanModelsKilled).toBeLessThan(vsSwarm.meanModelsKilled)
  })
})
