import { describe, it, expect } from 'vitest'
import { parseSkill } from '../../src/domain/types'

describe('parseSkill', () => {
  it('parses N+ strings', () => {
    expect(parseSkill('4+')).toBe(4)
    expect(parseSkill('2+')).toBe(2)
  })
  it('maps N/A to 7 (never hits on a d6)', () => {
    expect(parseSkill('N/A')).toBe(7)
  })
})
