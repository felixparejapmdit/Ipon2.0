import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT, FOCUSES, layoutFor, moveWidget, parseLayout, toggleWidget } from '../../src/features/overview/dashboard'

describe('personalized overview (docs/01, docs/05)', () => {
  it('orders the cards for each investor focus and starts beginners on a simpler view', () => {
    expect(FOCUSES.map((f) => f.id)).toEqual(['income', 'growth', 'trading', 'starting'])
    expect(layoutFor('income').main[0]).toBe('income')
    expect(layoutFor('growth').main[0]).toBe('result')
    expect(layoutFor('trading').main[0]).toBe('trading')
    expect(layoutFor('starting').hidden).toEqual(['trading', 'health'])
    expect(DEFAULT_LAYOUT).toMatchObject({ focus: 'growth', chosen: false })
  })

  it('moves a card within its column and stops at the ends', () => {
    const moved = moveWidget(layoutFor('growth'), 'trading', -1)
    expect(moved.main).toEqual(['result', 'trading', 'income'])
    expect(moveWidget(moved, 'result', -1).main).toEqual(moved.main)
    expect(moveWidget(layoutFor('growth'), 'health', 1).side).toEqual(['allocation', 'health'])
    expect(moveWidget(layoutFor('growth'), 'allocation', 1).side).toEqual(['health', 'allocation'])
  })

  it('hides and shows cards but always keeps the net result', () => {
    const hidden = toggleWidget(layoutFor('growth'), 'health')
    expect(hidden.hidden).toEqual(['health'])
    expect(toggleWidget(hidden, 'health').hidden).toEqual([])
    expect(toggleWidget(layoutFor('growth'), 'result').hidden).toEqual([])
  })

  it('reads a stored layout back and falls back to the default when it is malformed', () => {
    const custom = toggleWidget(moveWidget(layoutFor('trading'), 'income', -1), 'health')
    expect(parseLayout(JSON.parse(JSON.stringify(custom)))).toEqual(custom)
    expect(parseLayout(null)).toEqual(DEFAULT_LAYOUT)
    expect(parseLayout({ focus: 'yolo' })).toEqual(DEFAULT_LAYOUT)
    // A column missing a card or with an unknown one goes back to that focus's order; unknown hidden cards are dropped.
    expect(parseLayout({ focus: 'income', chosen: true, main: ['income', 'result'], side: ['allocation', 'health', 'x'], hidden: ['ghost', 'result', 'health'] })).toEqual({
      ...layoutFor('income'),
      hidden: ['health'],
    })
  })
})
