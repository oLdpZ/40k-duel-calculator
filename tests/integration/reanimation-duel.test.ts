import { describe, it, expect } from 'vitest'
import { simulate } from '../../src/engine/simulate'
import { SeededRng } from '../../src/domain/dice'
import { openField } from '../../src/domain/types'
import type { Unit, WeaponProfile } from '../../src/domain/types'

const gun: WeaponProfile = {
  name: 'Gun', kind: 'ranged', range: 24, attacks: '10', skill: 3, strength: 4, ap: 0, damage: '1', keywords: [],
}
const attacker: Unit = {
  name: 'A', models: [{ toughness: 4, save: 3, wounds: 1, objectiveControl: 1 }], weapons: [gun], keywords: [],
}
function defender(): Unit {
  return {
    name: 'D',
    models: Array.from({ length: 5 }, () => ({ toughness: 3, save: 5, wounds: 1, objectiveControl: 1 })),
    weapons: [], keywords: ['NECRON'], reanimation: 'D3',
  }
}

describe('reanimation in simulate()', () => {
  it('net kills are lower than gross, and pWipe is unchanged', () => {
    const opts = { iterations: 20000 }
    const gross = simulate(attacker, [gun], defender(), openField(), [], { ...opts, rng: new SeededRng(0x1234) })
    const net = simulate(attacker, [gun], defender(), openField(), [], { ...opts, rng: new SeededRng(0x1234), reanimation: true })
    expect(net.meanModelsKilled).toBeLessThan(gross.meanModelsKilled - 0.5) // D3 (~2) returns models
    expect(net.meanModelsKilled).toBeGreaterThanOrEqual(0)
    expect(Math.abs(net.pWipe() - gross.pWipe())).toBeLessThan(0.02) // wipe is permanent
  })

  it('does nothing when the defender has no reanimation field', () => {
    const plain: Unit = { ...defender(), reanimation: undefined }
    const opts = { iterations: 20000 }
    const off = simulate(attacker, [gun], plain, openField(), [], { ...opts, rng: new SeededRng(0x55) })
    const on = simulate(attacker, [gun], plain, openField(), [], { ...opts, rng: new SeededRng(0x55), reanimation: true })
    expect(on.meanModelsKilled).toBe(off.meanModelsKilled) // no reanimation rolled -> identical rng stream
  })
})
