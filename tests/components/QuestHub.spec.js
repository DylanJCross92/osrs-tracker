import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import QuestHub from '@/components/questpages/QuestHub.vue'
import { questListPage } from '@/data/questPages'

const mountList = () => mount(QuestHub, { props: { hub: questListPage(), kind: 'all' }, global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })
const names = (w) => w.findAll('.qpg-rows li > a').map((a) => a.text())

describe('the quest list search', () => {
  it('shows every quest until something is typed', () => {
    const w = mountList()
    expect(names(w).length).toBe(212)
    expect(w.find('.qpg-count').text()).toBe('')
  })

  it('finds a quest by part of its name, ignoring case and apostrophes', async () => {
    const w = mountList()
    await w.find('input[type="search"]').setValue('COOKS assist')
    expect(names(w)).toEqual(["Cook's Assistant"])
    expect(w.find('.qpg-count').text()).toBe('1 of 212 quests')
  })

  it('finds quests by a skill they ask for or pay XP in, and hides groups with nothing left', async () => {
    const w = mountList()
    await w.find('input[type="search"]').setValue('mining')
    const found = names(w)
    expect(found).toContain('Dragon Slayer II')
    expect(found.length).toBeGreaterThan(10)
    expect(found.length).toBeLessThan(212)
    await w.find('input[type="search"]').setValue('mining smithing')
    expect(names(w).length).toBeLessThan(found.length)
    expect(w.findAll('h2').length).toBeLessThanOrEqual(6)
  })

  it('says so when nothing matches', async () => {
    const w = mountList()
    await w.find('input[type="search"]').setValue('zzzz')
    expect(names(w)).toEqual([])
    expect(w.find('.qpg-none').text()).toContain('No quest matches "zzzz"')
  })
})
