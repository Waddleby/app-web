import { expect, test } from 'vitest'
import type { AgentUsage } from '../src/api/contract'
import { costLabel, estimate } from '../src/workspace/prices'

const used = (model: string, tier: string, calls: number, detailed = calls): AgentUsage => ({
  model, tier, effort: 'low', promotional: false,
  totals: { name: 'pip', busy: 0, calls, detailed, errors: 0, grouped: 0, pending: 0, reported: calls, tokens: 3e6, uncached: 1e6, cached: 1e6, output: 1e6 },
})

test('calls without a price leave a labelled partial estimate', () => {
  const terra = used('gpt-6.1-terra', 'priority', 2), luna = used('gpt-6-luna', 'default', 3)
  expect(costLabel(estimate([terra, luna]), 2)).toBe('≈ US$12.71')
  expect(costLabel(estimate([terra, used('mixed', 'default', 4), used('gpt-6.3-astra', 'ultrafast', 1)]), 2)).toBe('≈ US$12.10 for 2 of 7 calls')
  expect(costLabel(estimate([used('gpt-6.2-sol', 'default', 5, 4)]), 2)).toBe('≈ US$12.10 for 4 of 5 calls')
  expect(costLabel(estimate([used('own', 'default', 1)]), 2)).toBe('')
})
