// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import FriendsModal from '@/components/friends/FriendsModal.vue'

const mountIt = () => mount(FriendsModal, { global: { stubs: { FriendsPanel: { template: '<div class="panel-stub" />' } } } })

describe('the Friends window', () => {
  it('holds the friends panel and closes from the cross, a click outside, or Escape', async () => {
    const w = mountIt()
    expect(w.find('[role="dialog"]').attributes('aria-label')).toBe('Friends')
    expect(w.find('.panel-stub').exists()).toBe(true)
    await w.find('button[aria-label="Close"]').trigger('click')
    await w.find('.modal-overlay').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toHaveLength(3)
    w.unmount()
  })
})
