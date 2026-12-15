import { describe, expect, it } from 'vitest'
import { themeColours } from '../../server/src/utils/themeColours.js'
import { dressCard } from '../../server/src/utils/cardTheme.js'
import { dressTheme, THEMES, themeVars } from '@/data/profileThemes'

const SHARED = { bg: '--bg', edge: '--bg-edge', glow: '--bg-glow', panel: '--panel', panelAlt: '--panel-alt', border: '--border', borderStrong: '--border-strong', text: '--text', muted: '--muted', gold: '--gold', goldBright: '--gold-bright', goldRgb: '--gold-rgb' }
const nines = (n) => Object.fromEntries(['Attack', 'Defence'].slice(0, n).map((s) => [s, { level: 99, xp: 13_100_000 }]))

describe('theme colours on share pictures', () => {
  it('match the site for every theme, cape included', () => {
    for (const t of THEMES) {
      const vars = themeVars(t)
      for (const trimmed of [false, true]) {
        const colours = themeColours({ key: t.key, trimmed })
        for (const [mine, theirs] of Object.entries(SHARED)) expect([t.key, mine, colours[mine]]).toEqual([t.key, mine, vars[theirs]])
        // The card draws the same cape file the site asks its own server for.
        const icon = dressTheme(t, nines(trimmed ? 2 : 0)).cape?.icon || ''
        expect(colours.cape).toBe(decodeURIComponent(icon.split('/').pop()))
      }
    }
  })

  it('has nothing for no theme or an unknown one', () => {
    expect(themeColours(null)).toBeNull()
    expect(themeColours({ key: 'gone' })).toBeNull()
    expect(themeColours({ key: 'skill99:Sorcery' })).toBeNull()
  })

  it('recolours a card and puts the cape beside the TickGains mark, leaving pictures alone', () => {
    const box = (style, children) => ({ type: 'div', props: { style, children } })
    const picture = { type: 'img', props: { src: 'data:image/png;base64,#f0c976', width: 4, height: 4 } }
    const tree = box({ color: '#F0C976', boxShadow: '0 0 7px rgba(240, 201, 118, 0.3)', border: '1px solid #40361f' }, [{ ...box({}, 'Gains'), brand: true }, picture])
    const colours = themeColours({ key: 'skill99:Slayer' })
    const out = dressCard(tree, colours, { uri: 'data:cape', ratio: 0.5 })
    expect(out.props.style).toEqual({ color: colours.gold, boxShadow: `0 0 7px rgba(${colours.goldRgb}, 0.3)`, border: `1px solid ${colours.border}` })
    const [mark, same] = out.props.children
    expect(mark.props.children[0].props).toMatchObject({ src: 'data:cape', width: 23, height: 46 })
    expect(mark.props.children[1].props.children).toBe('Gains')
    expect(same).toEqual(picture)
    expect(tree.props.style.color).toBe('#F0C976')
  })
})
