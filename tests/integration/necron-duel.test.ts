import { describe, it, expect } from 'vitest'
import { loadUnit } from '../../src/data/loader'
import { simulate } from '../../src/engine/simulate'
import { hooksForWeapon } from '../../src/rules/keywords'
import { benefitOfCover } from '../../src/rules/cover'
import { SeededRng } from '../../src/domain/dice'
import macrocytes from '../../src/data/factions/necrons/canoptek-macrocytes.json'
import crawlers from '../../src/data/factions/necrons/canoptek-tomb-crawlers.json'
import type { DuelContext } from '../../src/domain/types'
import { openField } from '../../src/domain/types'

describe('Necron duel end-to-end', () => {
  it('Macrocytes tesla casters into their own kind produce a sane, in-range result', () => {
    const attacker = loadUnit(macrocytes)
    const defender = loadUnit(macrocytes) // 5x T3 W1 Sv4+
    const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!
    const context = openField()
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
    const hooksOpen = hooksForWeapon(tesla.keywords)
    const hooksCover = [...hooksForWeapon(tesla.keywords), benefitOfCover()]
    const rOpen = simulate(attacker, [tesla], defender, openField(), hooksOpen, { iterations: 20000, rng: new SeededRng(11) })
    const rCover = simulate(attacker, [tesla], defender, openField(), hooksCover, { iterations: 20000, rng: new SeededRng(11) })
    expect(rCover.meanModelsKilled).toBeLessThan(rOpen.meanModelsKilled)
  })

  it('Tomb Crawlers are Beasts, not a Vehicle (faction-pack p14) — no Anti-Vehicle handle', () => {
    const crawler = loadUnit(crawlers)
    expect(crawler.keywords).toContain('Beasts')
    expect(crawler.keywords.map((k) => k.toUpperCase())).not.toContain('VEHICLE')
  })

  it('crawler defender (T4 Sv3+ 3W) takes far fewer casualties than the swarm', () => {
    const attacker = loadUnit(macrocytes)
    const swarmDef = loadUnit(macrocytes)
    const crawlerDef = loadUnit(crawlers)
    const tesla = attacker.weapons.find((w) => w.name === 'Tesla caster')!
    const ctx: DuelContext = openField()
    const hooks = hooksForWeapon(tesla.keywords)
    const vsSwarm = simulate(attacker, [tesla], swarmDef, ctx, hooks, { iterations: 20000, rng: new SeededRng(5) })
    const vsCrawler = simulate(attacker, [tesla], crawlerDef, ctx, hooks, { iterations: 20000, rng: new SeededRng(5) })
    expect(vsCrawler.meanModelsKilled).toBeLessThan(vsSwarm.meanModelsKilled)
  })
})
