export interface Rng {
  /** Uniform integer in [1, maxInclusive]. */
  nextInt(maxInclusive: number): number
}

/** Mulberry32 — small, fast, deterministic PRNG. */
export class SeededRng implements Rng {
  private state: number
  constructor(seed: number) {
    this.state = seed >>> 0
  }
  private next01(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  nextInt(maxInclusive: number): number {
    return 1 + Math.floor(this.next01() * maxInclusive)
  }
}

export function rollD6(rng: Rng): number {
  return rng.nextInt(6)
}

export interface DiceExpr {
  dice: number
  sides: number
  flat: number
}

const EXPR_RE = /^(\d*)D(\d+)([+-]\d+)?$/i

export function parseExpr(expr: string): DiceExpr {
  const trimmed = expr.trim()
  if (/^\d+$/.test(trimmed)) {
    return { dice: 0, sides: 0, flat: Number(trimmed) }
  }
  const m = EXPR_RE.exec(trimmed)
  if (!m) throw new Error(`Invalid dice expression: "${expr}"`)
  const dice = m[1] === '' ? 1 : Number(m[1])
  const sides = Number(m[2])
  const flat = m[3] ? Number(m[3]) : 0
  return { dice, sides, flat }
}

export function rollExpr(expr: DiceExpr, rng: Rng): number {
  let total = expr.flat
  for (let i = 0; i < expr.dice; i++) total += rng.nextInt(expr.sides)
  return total
}
