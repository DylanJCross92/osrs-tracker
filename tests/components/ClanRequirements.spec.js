// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClanRequirements from '@/components/clans/ClanRequirements.vue'
import RequirementChecks from '@/components/clans/RequirementChecks.vue'
import { clansApi } from '@/api/clans'
import { ApiError } from '@/api/client'
import { RANGES } from '@/utils/requirementRanges'
import { RANGES as SERVER_RANGES } from '../../server/src/utils/joinRequirements.js'

vi.mock('@/api/clans', () => ({ clansApi: { setRequirements: vi.fn(), activities: vi.fn().mockResolvedValue({ activities: [] }) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const clan = (requirements) => ({ slug: 'c', requirements })
beforeEach(() => {
  clansApi.setRequirements.mockReset()
})

describe('the join requirements editor', () => {
  it('says nothing is required, and only offers Save once something changed', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    expect(w.text()).toContain('Nothing is required yet')
    expect(w.find('button[type="submit"]').exists()).toBe(false)
    await w.find('.crq-add').trigger('click')
    expect(w.findAll('.crq-row')).toHaveLength(1)
    expect(w.find('button[type="submit"]').exists()).toBe(true)
  })

  it('saves a total level requirement and tells the page', async () => {
    clansApi.setRequirements.mockResolvedValue({ requirements: { items: [{ kind: 'total_level', target: 1500, text: '1,500 total level' }], enforce: false } })
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.find('.crq-add').trigger('click')
    await w.find('.crq-target input').setValue('1500')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.setRequirements).toHaveBeenCalledWith('c', { enforce: false, items: [{ kind: 'total_level', name: '', target: 1500 }] })
    expect(w.emitted('saved')).toHaveLength(1)
  })

  it('keeps the front end limits the same as the server', () => {
    expect(RANGES).toEqual(SERVER_RANGES)
  })

  it('keeps only digits and never lets a number go above the most that kind allows', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [{ kind: 'combat_level', target: 100 }], enforce: true }) } })
    const input = w.find('.crq-target input')
    await input.setValue('12ab3')
    expect(input.element.value).toBe('123')
    await input.setValue('999')
    expect(input.element.value).toBe('126')
    await input.setValue('007')
    expect(input.element.value).toBe('7')
    expect(input.attributes('maxlength')).toBe('3')
    await input.setValue('1')
    await input.trigger('blur')
    expect(input.element.value).toBe('3')
  })

  it('pulls the number back into range when the kind changes, and drops the strict switch with the last row', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [{ kind: 'total_level', target: 2000 }], enforce: true }) } })
    expect(w.find('.crq-target input').element.value).toBe('2000')
    await w.findComponent({ name: 'SiteSelect' }).vm.$emit('update:modelValue', 'skill_level')
    expect(w.find('.crq-target input').element.value).toBe('99')
    await w.find('.crq-remove').trigger('click')
    expect(w.find('[role="switch"]').exists()).toBe(false)
  })

  it('asks for a number before saving, without calling the server', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.find('.crq-add').trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toBe('Enter a lowest or a highest for each level requirement.')
    expect(clansApi.setRequirements).not.toHaveBeenCalled()
  })

  it('shows an error from the server', async () => {
    clansApi.setRequirements.mockImplementation(async () => {
      throw new ApiError('Not allowed.', 403)
    })
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.find('.crq-add').trigger('click')
    await w.find('.crq-target input').setValue('1500')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toBe('Not allowed.')
  })
})

describe('lowest and highest levels, and kinds of account', () => {
  it('has a highest box for levels, none for kills or accounts, and keeps each inside its range', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.find('.crq-add').trigger('click')
    const max = w.find('.crq-max input')
    await max.setValue('5000')
    expect(max.element.value).toBe('2277')
    await w.findComponent({ name: 'SiteSelect' }).vm.$emit('update:modelValue', 'activity')
    expect(w.find('.crq-max input').exists()).toBe(false)
    await w.findComponent({ name: 'SiteSelect' }).vm.$emit('update:modelValue', 'account_type')
    expect(w.find('.crq-target input').exists()).toBe(false)
    expect(w.find('.crq-max input').exists()).toBe(false)
  })

  it('will not save a lowest above the highest', async () => {
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.find('.crq-add').trigger('click')
    await w.find('.crq-target input').setValue('100')
    await w.find('.crq-max input').setValue('50')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toBe('The lowest cannot be above the highest.')
    expect(clansApi.setRequirements).not.toHaveBeenCalled()
  })

  it('adds a level 3 skiller in one click and saves it as a combat level of exactly 3', async () => {
    clansApi.setRequirements.mockResolvedValue({ requirements: { items: [], enforce: false } })
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    const chip = w.findAll('.crq-chipbtn').find((b) => b.text() === 'Level 3 skiller')
    await chip.trigger('click')
    expect(w.find('.crq-target input').element.value).toBe('3')
    expect(w.find('.crq-max input').element.value).toBe('3')
    expect(chip.attributes('disabled')).toBeDefined()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.setRequirements).toHaveBeenCalledWith('c', { enforce: false, items: [{ kind: 'combat_level', name: '', target: 3, max: 3 }] })
  })

  it('saves a kind of account with no numbers', async () => {
    clansApi.setRequirements.mockResolvedValue({ requirements: { items: [], enforce: false } })
    const w = mount(ClanRequirements, { props: { clan: clan({ items: [], enforce: false }) } })
    await w.findAll('.crq-chipbtn').find((b) => b.text() === 'Ironman only').trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.setRequirements).toHaveBeenCalledWith('c', { enforce: false, items: [{ kind: 'account_type', name: 'any_ironman' }] })
  })
})

describe('requirement checks', () => {
  const checks = [
    { kind: 'total_level', text: '1,500 total level', have: 1210, met: false },
    { kind: 'skill_level', name: 'Slayer', text: '70 Slayer', have: 80, met: true },
    { kind: 'combat_level', text: '100 combat', have: null, met: null },
  ]
  it('marks each line as met, short or unchecked, with what the player has', () => {
    const w = mount(RequirementChecks, { props: { checks } })
    const items = w.findAll('li')
    expect(items.map((i) => i.classes().find((c) => c.startsWith('is-')))).toEqual(['is-short', 'is-met', 'is-unknown'])
    expect(items[0].text()).toContain('has 1,210')
    expect(items[0].text()).toContain('not met')
    expect(items[2].text()).toContain('not checked yet')
  })
  it('says what kind of account the player has when that is what falls short', () => {
    const w = mount(RequirementChecks, { props: { checks: [{ kind: 'account_type', name: 'any_ironman', text: 'Any kind of ironman', have: 'a main', met: false }] } })
    expect(w.text()).toContain('is a main')
  })
  it('lists only the words in plain mode', () => {
    const w = mount(RequirementChecks, { props: { checks, plain: true } })
    expect(w.text()).not.toContain('has 1,210')
    expect(w.text()).toContain('70 Slayer')
  })
})
