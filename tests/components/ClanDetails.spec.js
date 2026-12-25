// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ClanCreateModal from '@/components/clans/ClanCreateModal.vue'
import ClanDetailsSettings from '@/components/clans/ClanDetailsSettings.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { create: vi.fn(), updateDetails: vi.fn(), importPreview: vi.fn(), importStart: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

beforeEach(() => vi.clearAllMocks())

describe('clan chat and homeworld', () => {
  // The create window is teleported to the body, so its fields are found there.
  const fill = (el, value) => { el.value = value; el.dispatchEvent(new Event('input')) }
  const submitForm = async () => { document.body.querySelector('form').dispatchEvent(new Event('submit')); await flushPromises() }

  it('are sent when a clan is made, and the world keeps only digits', async () => {
    clansApi.create.mockResolvedValue({ slug: 'varrock-1' })
    const w = mount(ClanCreateModal, { attachTo: document.body })
    const inputs = document.body.querySelectorAll('input[type="text"]')
    fill(inputs[0], 'Varrock Warriors')
    fill(inputs[1], 'VWarriors')
    fill(inputs[2], '5a0b8')
    await flushPromises()
    await submitForm()
    expect(clansApi.create).toHaveBeenCalledWith('Varrock Warriors', '', 'VWarriors', '508')
    w.unmount()
  })

  it('are optional when a clan is made', async () => {
    clansApi.create.mockResolvedValue({ slug: 'x' })
    const w = mount(ClanCreateModal, { attachTo: document.body })
    fill(document.body.querySelectorAll('input[type="text"]')[0], 'Plain Clan')
    await flushPromises()
    await submitForm()
    expect(clansApi.create).toHaveBeenCalledWith('Plain Clan', '', '', '')
    w.unmount()
  })

  it('can be changed by the owner and the change is reported back', async () => {
    clansApi.updateDetails.mockResolvedValue({ clan: { name: 'Varrock Warriors', description: '', clanChat: 'NewChat', homeworld: 301 } })
    const w = mount(ClanDetailsSettings, { props: { clan: { slug: 'v', name: 'Varrock Warriors', description: '', clanChat: 'VWarriors', homeworld: 508 } } })
    const save = w.find('button[type="submit"]')
    expect(save.attributes('disabled')).toBeDefined()
    const inputs = w.findAll('input')
    expect(inputs[1].element.value).toBe('VWarriors')
    expect(inputs[2].element.value).toBe('508')
    await inputs[1].setValue('NewChat')
    await inputs[2].setValue('301')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.updateDetails).toHaveBeenCalledWith('v', { name: 'Varrock Warriors', description: '', clanChat: 'NewChat', homeworld: '301' })
    expect(w.emitted('saved')[0][0]).toMatchObject({ clanChat: 'NewChat', homeworld: 301 })
  })
})
