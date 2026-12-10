import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.hoisted(() => vi.fn())
const addNotification = vi.hoisted(() => vi.fn())
vi.mock('../../server/src/db.js', () => ({ pool: { query } }))
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification }))
const { alertNotice, alertReached, checkPriceAlerts } = await import('../../server/src/services/priceAlerts.service.js')
const { sanitizeUserData, MAX_GE_ALERTS } = await import('../../server/src/utils/userData.js')
const { isTypeMuted } = await import('../../server/src/utils/noticeGroups.js')
const { alertWanted, alertMessage } = await import('../../server/src/services/alertEmail.service.js')

const T = '2026-11-10T12:00:00.000Z'
beforeEach(() => {
  query.mockReset()
  addNotification.mockReset().mockResolvedValue(true)
})

describe('price alert rules', () => {
  it('is reached at the line in either direction', () => {
    expect(alertReached({ dir: 'above', price: 100 }, 100)).toBe(true)
    expect(alertReached({ dir: 'above', price: 100 }, 99)).toBe(false)
    expect(alertReached({ dir: 'below', price: 100 }, 100)).toBe(true)
    expect(alertReached({ dir: 'below', price: 100 }, null)).toBe(false)
  })
  it('words the notice and links to the item', () => {
    const n = alertNotice({ dir: 'above', price: 4000, slug: 'dragon-bones' }, 'Dragon bones', 4021)
    expect(n.text).toBe('Dragon bones is up to 4,021 gp (your alert: above 4,000)')
    expect(n.link).toBe('/items/dragon-bones')
  })
})

describe('checking alerts', () => {
  it('does nothing when no account has alerts', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    expect(await checkPriceAlerts()).toEqual({ checked: 0, reached: 0 })
    expect(query).toHaveBeenCalledTimes(1)
  })
  it('tells an account once per reached alert, using the middle price', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 7, alerts: [{ id: 'a1', slug: 'dragon-bones', dir: 'above', price: 3800 }, { id: 'a2', slug: 'dragon-bones', dir: 'below', price: 3000 }, { id: 'a3', slug: 'gone', dir: 'above', price: 1 }] }] })
      .mockResolvedValueOnce({ rows: [{ slug: 'dragon-bones', name: 'Dragon bones', high: 3900, low: 3835 }] })
    expect(await checkPriceAlerts()).toEqual({ checked: 2, reached: 1 })
    expect(addNotification).toHaveBeenCalledTimes(1)
    expect(addNotification).toHaveBeenCalledWith(7, expect.objectContaining({ type: 'price_alert', dedupeKey: 'price-a1', link: '/items/dragon-bones' }))
  })
  it('does not count one that was already told', async () => {
    addNotification.mockResolvedValue(false)
    query
      .mockResolvedValueOnce({ rows: [{ id: 7, alerts: [{ id: 'a1', slug: 'x', dir: 'above', price: 1 }] }] })
      .mockResolvedValueOnce({ rows: [{ slug: 'x', name: 'X', high: 10, low: 10 }] })
    expect(await checkPriceAlerts()).toEqual({ checked: 1, reached: 0 })
  })
})

describe('what an account may keep', () => {
  it('keeps valid alerts and drops bad ones', () => {
    const out = sanitizeUserData({
      geAlerts: {
        value: [
          { id: 'a1', slug: 'dragon-bones', dir: 'above', price: 4000, extra: 'x' },
          { id: 'a1', slug: 'dragon-bones', dir: 'below', price: 3000 },
          { id: 'bad id', slug: 'dragon-bones', dir: 'above', price: 1 },
          { id: 'a2', slug: 'Bad Slug', dir: 'above', price: 1 },
          { id: 'a3', slug: 'x', dir: 'up', price: 1 },
          { id: 'a4', slug: 'x', dir: 'above', price: 0 },
          { id: 'a5', slug: 'x', dir: 'above', price: 1.5 },
          { id: 'a6', slug: 'x', dir: 'below', price: 5 },
        ],
        updatedAt: T,
      },
    })
    expect(out.geAlerts.value).toEqual([{ id: 'a1', slug: 'dragon-bones', dir: 'above', price: 4000 }, { id: 'a6', slug: 'x', dir: 'below', price: 5 }])
  })
  it('caps the list and accepts an empty one', () => {
    const many = Array.from({ length: MAX_GE_ALERTS + 5 }, (_, i) => ({ id: `a${i}`, slug: 'x', dir: 'above', price: i + 1 }))
    expect(sanitizeUserData({ geAlerts: { value: many, updatedAt: T } }).geAlerts.value).toHaveLength(MAX_GE_ALERTS)
    expect(sanitizeUserData({ geAlerts: { value: [], updatedAt: T } }).geAlerts.value).toEqual([])
    expect(sanitizeUserData({ geAlerts: { value: 'nope', updatedAt: T } }).geAlerts).toBeUndefined()
  })
})

describe('notices and email', () => {
  it('can be switched off as a group and is emailed like goals', () => {
    expect(isTypeMuted('price_alert', ['prices'])).toBe(true)
    expect(isTypeMuted('price_alert', ['records'])).toBe(false)
    expect(alertWanted('price_alert', { email: 'a@b.c', settings: { emailAlerts: true }, email_verified_at: T })).toBe(true)
    const m = alertMessage('price_alert', 'Dragon bones is up to 4,021 gp', '/items/dragon-bones')
    expect(m.subject).toContain('Dragon bones')
    expect(m.text).toContain('/items/dragon-bones')
  })
})
