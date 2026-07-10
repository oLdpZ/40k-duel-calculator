export type ClashWinner = 'attacker' | 'defender' | 'stalemate'

export interface ClashResult {
  iterations: number
  pAttackerWins: number
  pDefenderWins: number
  pStalemate: number
  meanRounds: number // over decisive outcomes only; 0 if none decisive
  roundDistribution: number[] // index = round a decisive clash ended; value = probability over all iterations
  cap: number
}

export class ClashResultBuilder {
  private attackerWins = 0
  private defenderWins = 0
  private stalemates = 0
  private samples = 0
  private decisiveRoundSum = 0
  private roundCounts: number[] = []

  record(winner: ClashWinner, round: number): void {
    this.samples += 1
    if (winner === 'attacker') this.attackerWins += 1
    else if (winner === 'defender') this.defenderWins += 1
    else {
      this.stalemates += 1
      return // stalemates carry no round bucket
    }
    this.decisiveRoundSum += round
    this.roundCounts[round] = (this.roundCounts[round] ?? 0) + 1
  }

  build(cap: number): ClashResult {
    const n = this.samples || 1
    const decisive = this.attackerWins + this.defenderWins
    const dist = new Array(cap + 1).fill(0)
    for (let r = 0; r < this.roundCounts.length && r < dist.length; r++) {
      dist[r] = (this.roundCounts[r] ?? 0) / n
    }
    return {
      iterations: this.samples,
      pAttackerWins: this.attackerWins / n,
      pDefenderWins: this.defenderWins / n,
      pStalemate: this.stalemates / n,
      meanRounds: decisive > 0 ? this.decisiveRoundSum / decisive : 0,
      roundDistribution: dist,
      cap,
    }
  }
}
