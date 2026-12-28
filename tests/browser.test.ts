import { describe, expect, it } from 'vitest'
import { onPage, readable } from '../src/workspace/steps'

describe('shared browser', () => {
  it('maps a click on the shown picture to the page', () => {
    const shown = { left: 100, top: 50, width: 400, height: 300 }, page = { width: 1200, height: 900 }
    expect(onPage({ clientX: 300, clientY: 200 }, shown, page)).toEqual({ x: 600, y: 450 })
    expect(onPage({ clientX: 90, clientY: 999 }, shown, page)).toEqual({ x: 0, y: 899 })
  })
  it('shows an address it cannot decode as it is', () => {
    expect(readable('https://lago.example/100%')).toBe('https://lago.example/100%')
  })
})
