// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClanDiscordSettings from '@/components/clans/ClanDiscordSettings.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { discordConnect: vi.fn(), discordSettings: vi.fn(), discordTest: vi.fn(), discordDisconnect: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const off = { connected: false, webhookName: null, settings: { competitions: true, milestones: true, weekly: true, calendar: true }, error: null }
const on = { ...off, connected: true, webhookName: 'Captain Hook' }
const URL_TEXT = 'https://discord.com/api/webhooks/123456789012345678/abcDEF_123-abcDEF_123-abcDEF_123'

beforeEach(() => Object.values(clansApi).forEach((f) => f.mockReset()))

describe('the clan Discord settings', () => {
  it('asks for a webhook when not connected, and never shows it afterwards', async () => {
    clansApi.discordConnect.mockResolvedValue({ connected: true, webhookName: 'Captain Hook' })
    const w = mount(ClanDiscordSettings, { props: { slug: 'c', discord: off } })
    const input = w.find('input')
    expect(input.attributes('type')).toBe('text')
    expect(input.attributes('autocomplete')).toBe('off')
    await input.setValue(URL_TEXT)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.discordConnect).toHaveBeenCalledWith('c', URL_TEXT)
    expect(w.text()).toContain('Connected as Captain Hook')
    expect(w.html()).not.toContain('123456789012345678')
    expect(w.find('input').exists()).toBe(false)
    expect(w.emitted('changed')).toHaveLength(1)
  })

  it('shows the reason when Discord refuses the webhook, and stays unconnected', async () => {
    const { ApiError } = await import('@/api/client')
    clansApi.discordConnect.mockRejectedValue(new ApiError('Discord does not know that webhook.', 400))
    const w = mount(ClanDiscordSettings, { props: { slug: 'c', discord: off } })
    await w.find('input').setValue(URL_TEXT)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Discord does not know that webhook.')
    expect(w.text()).not.toContain('Connected')
  })

  it('switches what is posted, one setting at a time', async () => {
    clansApi.discordSettings.mockResolvedValue({ settings: { competitions: true, milestones: false, weekly: true, calendar: true } })
    const w = mount(ClanDiscordSettings, { props: { slug: 'c', discord: on } })
    const switches = w.findAll('[role="switch"]')
    expect(switches.map((s) => s.attributes('aria-checked'))).toEqual(['true', 'true', 'true', 'true'])
    await switches[1].trigger('click')
    await flushPromises()
    expect(clansApi.discordSettings).toHaveBeenCalledWith('c', { milestones: false })
    expect(w.findAll('[role="switch"]').map((s) => s.attributes('aria-checked'))).toEqual(['true', 'false', 'true', 'true'])
  })

  it('needs a second press to disconnect', async () => {
    clansApi.discordDisconnect.mockResolvedValue({ connected: false })
    const w = mount(ClanDiscordSettings, { props: { slug: 'c', discord: on } })
    const btn = () => w.findAll('button').find((b) => b.text().startsWith('Disconnect'))
    await btn().trigger('click')
    expect(clansApi.discordDisconnect).not.toHaveBeenCalled()
    expect(btn().text()).toBe('Disconnect?')
    await btn().trigger('click')
    await flushPromises()
    expect(clansApi.discordDisconnect).toHaveBeenCalledWith('c')
    expect(w.find('input').exists()).toBe(true)
  })

  it('tells the owner when Discord stopped accepting posts', () => {
    const w = mount(ClanDiscordSettings, { props: { slug: 'c', discord: { ...on, error: 'Discord has not accepted the last few posts.' } } })
    expect(w.text()).toContain('Discord has not accepted the last few posts.')
  })
})
