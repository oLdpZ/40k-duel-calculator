export interface DamageResult {
  iterations: number
  meanModelsKilled: number
  meanWounds: number
  killDistribution: number[] // index = models killed, value = probability
  pAtLeast(models: number): number
  pWipe(): number
}

export class DamageResultBuilder {
  private killCounts: number[] = []
  private totalKills = 0
  private totalWounds = 0
  private samples = 0
  private defenderModelCount = 0

  record(modelsKilled: number, woundsDealt: number): void {
    this.killCounts[modelsKilled] = (this.killCounts[modelsKilled] ?? 0) + 1
    this.totalKills += modelsKilled
    this.totalWounds += woundsDealt
    this.samples += 1
  }

  build(defenderModelCount: number): DamageResult {
    this.defenderModelCount = defenderModelCount
    const iterations = this.samples
    const size = Math.max(defenderModelCount + 1, this.killCounts.length)
    const dist: number[] = new Array(size).fill(0)
    for (let k = 0; k < this.killCounts.length; k++) {
      dist[k] = (this.killCounts[k] ?? 0) / iterations
    }
    const meanModelsKilled = this.totalKills / iterations
    const meanWounds = this.totalWounds / iterations
    const defCount = defenderModelCount
    return {
      iterations,
      meanModelsKilled,
      meanWounds,
      killDistribution: dist,
      pAtLeast(models: number): number {
        let p = 0
        for (let k = models; k < dist.length; k++) p += dist[k] ?? 0
        return p
      },
      pWipe(): number {
        let p = 0
        for (let k = defCount; k < dist.length; k++) p += dist[k] ?? 0
        return p
      },
    }
  }
}
