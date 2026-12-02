import { describe, expect, it } from 'vitest'
import { nextTab, switchCards } from '@/utils/trackerSwitch'

const questStats = { done: 6, total: 213, by: { F: { done: 5, total: 25 } } }
const diaryStats = { done: 0, total: 48, elites: 0, cape: false }
const qp = { have: 6, total: 357 }

describe('switchCards', () => {
  it('summarises quests and diaries for a members account', () => {
    const [q, d] = switchCards({ members: true, questStats, diaryStats, qp })
    expect(q).toMatchObject({ key: 'quests', done: 6, total: 213, pct: 2, note: '6 of 357 quest points, 351 to go' })
    expect(d).toMatchObject({ key: 'diaries', done: 0, total: 48, pct: 0, note: '0 of 12 Elite diaries done' })
    expect(d.locked).toBeUndefined()
  })
  it('says when the cape is ready', () => {
    const [q, d] = switchCards({ members: true, questStats: { ...questStats, done: 213 }, diaryStats: { ...diaryStats, done: 48, elites: 12, cape: true }, qp: { have: 357, total: 357 } })
    expect(q).toMatchObject({ pct: 100, note: 'Quest cape ready' })
    expect(d).toMatchObject({ pct: 100, note: 'Diary cape ready' })
  })
  it('counts only the free quests for a free-to-play account, and locks the diaries', () => {
    const [q, d] = switchCards({ members: false, questStats, diaryStats, qp })
    expect(q).toMatchObject({ done: 5, total: 25, pct: 20, unit: 'free quests' })
    expect(d).toMatchObject({ locked: true, total: 0, pct: 0, note: 'Switch to Members to track them' })
  })
  it('never divides by nothing', () => {
    const [q] = switchCards({ members: true, questStats: { done: 0, total: 0, by: { F: { done: 0, total: 0 } } }, diaryStats, qp })
    expect(q.pct).toBe(0)
  })
})

describe('nextTab', () => {
  it('moves with the arrow keys, wrapping round', () => {
    expect(nextTab('quests', 'ArrowRight')).toBe('diaries')
    expect(nextTab('diaries', 'ArrowRight')).toBe('quests')
    expect(nextTab('quests', 'ArrowLeft')).toBe('diaries')
    expect(nextTab('diaries', 'ArrowLeft')).toBe('quests')
  })
  it('jumps to the ends with Home and End, and ignores other keys', () => {
    expect(nextTab('diaries', 'Home')).toBe('quests')
    expect(nextTab('quests', 'End')).toBe('diaries')
    expect(nextTab('quests', 'Enter')).toBeNull()
  })
})
