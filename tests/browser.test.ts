import { describe, expect, it } from 'vitest'
import { onPage, readable, siteOf, stepText } from '../src/workspace/steps'

describe('shared browser', () => {
  it('maps a click on the shown picture to the page', () => {
    const shown = { left: 100, top: 50, width: 400, height: 300 }, page = { width: 1200, height: 900 }
    expect(onPage({ clientX: 300, clientY: 200 }, shown, page)).toEqual({ x: 600, y: 450 })
    expect(onPage({ clientX: 90, clientY: 999 }, shown, page)).toEqual({ x: 0, y: 899 })
  })
  it('says what the server recorded', () => {
    expect(stepText({ kind: 'click', state: 'doing', label: 'Search' })).toBe('Clicking Search')
    expect(stepText({ kind: 'click', state: 'done', label: 'Search' })).toBe('Clicked Search')
    expect(stepText({ kind: 'scroll', state: 'done', label: 'Down' })).toBe('Scrolled down')
    expect(stepText({ kind: 'type', state: 'failed', label: 'Name' })).toBe('Typing in Name · didn’t work')
    expect(stepText({ kind: 'share', state: 'done', label: '2 people with lago.example' })).toBe('Shared 2 people with lago.example')
    expect(stepText({ kind: 'send', state: 'done', label: 'Reserve now' })).toBe('Sent with Reserve now')
    expect(stepText({ kind: 'hover', state: 'done', label: 'Menu' })).toBe('Menu')
  })
  it('names a site', () => {
    expect(siteOf('https://www.lago.example/reserve')).toBe('lago.example')
    expect(siteOf('')).toBe('')
    expect(readable('https://lago.example/caf%C3%A9')).toBe('https://lago.example/café')
    expect(readable('https://lago.example/100%')).toBe('https://lago.example/100%')
  })
})
