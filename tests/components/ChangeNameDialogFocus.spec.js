import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ChangeNameDialog from '@/components/admin/players/ChangeNameDialog.vue'

vi.mock('@/api/adminPlayers', () => ({ adminPlayersApi: { preview: vi.fn(), merge: vi.fn() } }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn(async () => []) } }))

describe('ChangeNameDialog', () => {
  it('puts the cursor in the new name box as soon as it opens', async () => {
    const w = mount(ChangeNameDialog, {
      props: { player: { id: 1, username: 'old', displayName: 'Old' } },
      attachTo: document.body,
      global: { stubs: { PlayerSuggestRow: true, PlayerAvatar: true } },
    })
    await flushPromises()
    const input = document.body.querySelector('.ap-card input')
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
    w.unmount()
  })
})
