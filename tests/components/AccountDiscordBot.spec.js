// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const ownName = ref('')
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ ownName }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import AccountDiscordBot from '@/components/account/AccountDiscordBot.vue'

describe('the Discord bot tab on the account page', () => {
  it('links to adding the bot in a new tab and lists every command', () => {
    const w = mount(AccountDiscordBot)
    const add = w.find('a.btn-primary')
    expect(add.attributes('href')).toBe('https://discord.com/oauth2/authorize?client_id=1585129808944431258')
    expect(add.attributes('target')).toBe('_blank')
    expect(add.attributes('rel')).toContain('noopener')
    for (const c of ['/gains', '/stats', '/plan', '/wrapped', '/quest', '/price', '/xp', '/compare', '/invite', '/me']) expect(w.find('.adb-cmds').text()).toContain(c)
  })

  it('tells someone with a player to use their own name with /me set, and offers to copy it', async () => {
    ownName.value = 'Dylanz297'
    const w = mount(AccountDiscordBot)
    expect(w.text()).toContain('/me set')
    expect(w.find('.adb-name').text()).toBe('Dylanz297')
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await w.find('.adb-code button').trigger('click')
    expect(writeText).toHaveBeenCalledWith('Dylanz297')
  })

  it('asks for the player name when none is known, with nothing to copy', () => {
    ownName.value = ''
    const w = mount(AccountDiscordBot)
    expect(w.text()).toContain('your player name')
    expect(w.find('.adb-code').exists()).toBe(false)
  })
})
