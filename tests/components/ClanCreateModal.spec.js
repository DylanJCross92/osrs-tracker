// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/api/clans', () => ({ clansApi: { create: vi.fn(), previewImport: vi.fn(), importGroup: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import ClanCreateModal from '@/components/clans/ClanCreateModal.vue'

const open = (props = {}) => mount(ClanCreateModal, { props, global: { stubs: { Teleport: true } } })

describe('the Start a clan window', () => {
  it('opens on Start fresh by default', () => {
    const w = open()
    expect(w.find('#cc-h').text()).toBe('Start a clan')
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe('Start fresh')
  })

  it('opens on Import from Wise Old Man when asked to (the import page\'s button)', () => {
    const w = open({ importFirst: true })
    expect(w.find('#cc-h').text()).toBe('Import a clan')
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toContain('Import from Wise Old Man')
    expect(w.find('input[placeholder="wiseoldman.net/groups/1234"]').exists()).toBe(true)
  })
})
