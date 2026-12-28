import type { AgentUsage } from '../api/contract'

// Public API prices in US dollars per million tokens: input, cached input and output on the default tier.
// https://developers.openai.com/api/docs/pricing, 2026-12-29. The backend and the Apple app have the same table.
const prices: Record<string, [number, number, number]> = {
  'gpt-6.3-astra': [8, 0.4, 40], 'gpt-6.2-astra': [8, 0.4, 40], 'gpt-6.2-sol': [2, 0.1, 10],
  'gpt-6.1-terra': [1, 0.05, 5], 'gpt-6-luna': [0.1, 0.01, 0.5],
}
export const basis = 'Estimated from OpenAI’s API prices of 29 December 2026. Your ChatGPT plan isn’t billed this way.'

const factor = ({ model, tier, promotional }: AgentUsage) => {
  if (tier === 'ultrafast') return /^gpt-6\.2-(astra|sol)$/.test(model) ? (promotional ? 3 : 6) : 0
  return { '': 1, default: 1, standard: 1, fast: 2, priority: 2 }[tier] ?? 0
}

export type Estimate = { usd: number; priced: number; calls: number }
/** Only calls with a known price and a reported split of their tokens count as priced. */
export function estimate(agents: AgentUsage[]): Estimate {
  const sum = { usd: 0, priced: 0, calls: 0 }
  for (const agent of agents) {
    const { calls, detailed, uncached, cached, output } = agent.totals, price = prices[agent.model]
    sum.calls += calls
    if (!price || !factor(agent)) continue
    sum.priced += detailed
    sum.usd += (factor(agent) * (uncached * price[0] + cached * price[1] + output * price[2])) / 1e6
  }
  return sum
}
export function costLabel({ usd, priced, calls }: Estimate, digits: number) {
  if (!priced) return ''
  return '≈ US$' + usd.toFixed(digits) + (priced < calls ? ` for ${priced} of ${calls} calls` : '')
}
