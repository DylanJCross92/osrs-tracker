import { describe, expect, it } from 'vitest'
import { renderTwinPng } from '../../server/src/services/cardImage.service.js'

const DAY = 86_400_000
const line = (start, perDay, n = 60) => Array.from({ length: n }, (_, i) => [start + i * 30 * DAY, 600_000 + i * 30 * perDay])

const payload = (over = {}) => ({
  status: 'ok',
  player: { username: 'khint', displayName: 'khint' },
  twin: { username: 'Settled', displayName: 'Settled' },
  asked: false,
  match: { score: 86, tier: { key: 'longlost', label: 'Long-lost twins' }, lag: 120, marks: 13, span: 1500, pool: 823 },
  nickname: { name: 'The Twins', skill: null },
  split: { a: { skill: 'Prayer', diff: 1_000_000, phrase: 'bone burying' }, b: null },
  rows: [{ key: 'first99', label: 'First 99', a: { at: 1 }, b: { at: 2 }, lag: 5, quip: 'Different first loves, same path.' }],
  chart: { a: line(Date.UTC(2020, 0, 1), 9000), b: line(Date.UTC(2020, 5, 1), 8000) },
  ...over,
})

const isPng = (buf) => buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a'

// Each test draws PNGs, which is slow when the whole suite runs at once.
describe('the account twin share card', { timeout: 30000 }, () => {
  it('draws a match with both curves and facts', async () => {
    expect(isPng(await renderTwinPng(payload()))).toBe(true)
  })

  it('draws the one-of-a-kind and the chosen-pair versions', async () => {
    expect(isPng(await renderTwinPng(payload({ match: { score: 30, tier: { key: 'strangers', label: 'Strangers' }, lag: -900, marks: 8, span: 400, pool: 12 } })))).toBe(true)
    expect(isPng(await renderTwinPng(payload({ asked: true })))).toBe(true)
  })

  it('still draws when there is no curve, no milestones, no split and a long name', async () => {
    const bare = payload({ chart: null, rows: [], split: null, twin: { username: 'Averyveryveryverylongname', displayName: 'Averyveryveryverylongname' } })
    expect(isPng(await renderTwinPng(bare))).toBe(true)
  })

  it('draws the play styles, for the same way of playing and for different ones', async () => {
    const style = (key, label, combatPct) => ({ key, label, combatPct, top: { skill: 'Fishing', name: 'Angler' } })
    expect(isPng(await renderTwinPng(payload({ style: { a: style('skiller', 'Skiller', 8), b: style('skiller', 'Skiller', 12) }, first99: { a: 'Fishing', b: 'Fishing' } })))).toBe(true)
    expect(isPng(await renderTwinPng(payload({ style: { a: style('allrounder', 'All-rounder', 38), b: style('fighter', 'Fighter', 61) }, first99: { a: 'Fishing', b: 'Thieving' } })))).toBe(true)
  })

  it("draws a thin-history match, a neutral wording for someone else's page and a skill pool count", async () => {
    const thin = payload({ confidence: { level: 'thin' }, kindPool: 40 })
    for (const shape of ['wide', 'square', 'story']) {
      expect(isPng(await renderTwinPng(thin, { shape }))).toBe(true)
      expect(isPng(await renderTwinPng(payload({ kind: 'skill', likeness: 80, kindPool: 40 }), { shape, firstPerson: false }))).toBe(true)
    }
  })

  it('draws a very long name and personality without failing', async () => {
    const long = payload({ player: { username: 'Averyveryveryverylongname', displayName: 'Averyveryveryverylongname' }, style: { a: { key: 'x', label: 'x', archetype: { key: 'a', label: 'The Mahogany Homer And More' } }, b: null } })
    for (const shape of ['wide', 'square', 'story']) expect(isPng(await renderTwinPng(long, { shape }))).toBe(true)
  })

  it('draws the simple square and story pictures, with personalities, for every kind of match', async () => {
    const arch = (label) => ({ key: label, label, blurb: '', evidence: '' })
    const style = { a: { key: 'skiller', label: 'Skiller', combatPct: 8, archetype: arch('The Rooftop Resident') }, b: { key: 'fighter', label: 'Fighter', combatPct: 60, archetype: arch('The Slayer Addict') } }
    for (const shape of ['square', 'story']) {
      for (const over of [{}, { kind: 'skill', likeness: 88 }, { kind: 'evil', likeness: 30, split: { a: { skill: 'Agility', diff: 1, phrase: '' }, b: { skill: 'Cooking', diff: 1, phrase: '' } } }, { kind: 'future' }, { asked: true }]) {
        expect(isPng(await renderTwinPng(payload({ style, ...over }), { shape }))).toBe(true)
      }
    }
  })

  it('draws the wide picture for a skill twin and an evil twin', async () => {
    expect(isPng(await renderTwinPng(payload({ kind: 'skill', likeness: 88 })))).toBe(true)
    expect(isPng(await renderTwinPng(payload({ kind: 'evil', likeness: 30 })))).toBe(true)
  })

  it('accepts uploaded pictures for either player', async () => {
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    expect(isPng(await renderTwinPng(payload({ photos: [tinyPng, null] })))).toBe(true)
  })
})
