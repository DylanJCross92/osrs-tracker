// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const api = vi.hoisted(() => ({ announcement: vi.fn(), announcementTest: vi.fn(), announcementSend: vi.fn(async () => ({ started: true })) }))
vi.mock('@/api/stats', () => ({ statsApi: api }))
vi.mock('@/composables/useAuth', async () => {
  const { ref } = await import('vue')
  return { useAuth: () => ({ user: ref({ email: 'owner@example.test', roles: ['owner'] }) }) }
})

import AnnouncementPanel from '@/components/admin/users/AnnouncementPanel.vue'

const status = (over = {}) => ({
  subject: 'New themes', html: '<p>Hello</p>', audience: { accounts: 3, subscribers: 2, total: 5 },
  alreadySent: 0, remaining: 5, done: false, configured: true, ownSender: true, run: null, ...over,
})
const open = async () => {
  const w = mount(AnnouncementPanel)
  await flushPromises()
  return w
}
const button = (w, text) => w.findAll('button').find((b) => b.text() === text)

describe('the announcement panel', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.useRealTimers())

  it('emails the list only after a second, explicit yes', async () => {
    api.announcement.mockResolvedValue(status())
    const w = await open()
    await button(w, 'Send to 5 people').trigger('click')
    expect(w.find('.ann-confirm').text()).toContain('Email 5 people now? This cannot be undone.')
    expect(api.announcementSend).not.toHaveBeenCalled()
    await button(w, 'Cancel').trigger('click')
    expect(w.find('.ann-confirm').exists()).toBe(false)
    await button(w, 'Send to 5 people').trigger('click')
    await button(w, 'Yes, send it').trigger('click')
    await flushPromises()
    expect(api.announcementSend).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('shows how the send went, and is gone on the next visit', async () => {
    vi.useFakeTimers()
    api.announcement
      .mockResolvedValueOnce(status())
      .mockResolvedValueOnce(status({ run: { running: true, total: 5, sent: 1, failed: 0 } }))
      .mockResolvedValue(status({ done: true, alreadySent: 5, remaining: 0, run: { running: false, total: 5, sent: 5, failed: 0 } }))
    const w = await open()
    await button(w, 'Send to 5 people').trigger('click')
    await button(w, 'Yes, send it').trigger('click')
    await flushPromises()
    expect(w.find('.ann-progress').text()).toContain('Sending… 1 of 5')
    expect(button(w, 'Send to 5 people')).toBeUndefined()
    await vi.advanceTimersByTimeAsync(3000)
    expect(w.text()).toContain('Sent to 5 people. This panel will not show here again.')
    expect(w.findAll('button')).toHaveLength(0)
    w.unmount()
    expect((await open()).find('section').exists()).toBe(false)
  })

  it('offers the ones left after failures, and cannot send without a sending address', async () => {
    api.announcement.mockResolvedValue(status({ alreadySent: 3, remaining: 2, run: { running: false, total: 5, sent: 3, failed: 2, stoppedReason: '' } }))
    const w = await open()
    expect(w.text()).toContain('Last send: 3 sent, 2 failed. Send to the ones left to try them once more.')
    expect(button(w, 'Send to the 2 left').attributes('disabled')).toBeUndefined()
    api.announcement.mockResolvedValue(status({ ownSender: false }))
    expect(button(await open(), 'Send to 5 people').attributes('disabled')).toBeDefined()
  })

  it('is the panel of the announcement it was given, so two can sit side by side', async () => {
    api.announcement.mockResolvedValue(status({ subject: 'The bot' }))
    const w = mount(AnnouncementPanel, { props: { announcementKey: 'discord-bot-2026-12' } })
    await flushPromises()
    expect(api.announcement).toHaveBeenCalledWith('discord-bot-2026-12')
    await button(w, 'Send me a test').trigger('click')
    await flushPromises()
    expect(api.announcementTest).toHaveBeenCalledWith('discord-bot-2026-12')
    expect(w.find('h2').attributes('id')).toBe('ann-h-discord-bot-2026-12')
  })
})
