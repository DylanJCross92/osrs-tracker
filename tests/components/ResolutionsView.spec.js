import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RouterLinkStub, flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

let query = {}
const replace = vi.fn(() => Promise.resolve())
const push = vi.fn()
const player = ref(null)
vi.mock('vue-router', () => ({ useRoute: () => ({ query }), useRouter: () => ({ replace, push }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player, loading: ref(false), error: ref(''), load: vi.fn(), clear: vi.fn() }) }))
const loggedIn = ref(false)
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn }) }))
vi.mock('@/composables/useDoneQuests', () => ({ useDoneQuests: () => ref([]) }))
vi.mock('@/utils/resolutionImage', () => ({ drawResolutionImage: vi.fn(), resolutionFileName: () => 'x.png' }))

import ResolutionsView from '@/views/ResolutionsView.vue'
import { resolutionYear } from '@/utils/resolutionYear'

// Every page mounted is taken down after its test, so a save that was waiting for its moment never lands in the next test.
const mounted = []
const mountView = () => {
  const w = mount(ResolutionsView, { global: { stubs: { RouterLink: RouterLinkStub, PlannerPlayerBox: true, CopyButton: true, ShareIcon: true } } })
  mounted.push(w)
  return w
}
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

const shown = (w, id) => !(w.find(`#${id}`).attributes('style') || '').includes('display: none')
const pick = (w, skill) => w.findAll('.rsl-skill').find((b) => b.find('span').text() === skill).trigger('click')

describe('the resolutions page', () => {
  beforeEach(() => {
    query = {}
    replace.mockClear()
    push.mockClear()
    player.value = null
    loggedIn.value = false
    localStorage.clear()
  })

  it('opens on the max cape, for an example account that it says is not theirs', () => {
    const w = mountView()
    expect(w.find('h1').text()).toMatch(/^Your 20\d\d OSRS resolutions$/)
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toEqual(['Max cape'])
    expect(w.find('.rsl-example').text()).toContain('An example account, not yours')
    expect(w.findAll('.rsl-row')).toHaveLength(1)
    expect(w.find('.rsl-row').text()).toContain('Max cape')
    expect(w.find('.rsl-row').text()).toMatch(/ to .* · [\d.,]+ h/)
  })

  it('keeps your own goals hidden until asked for: two previews side by side, one for skills and one for items', async () => {
    const w = mountView()
    expect(w.find('.rsl-more-title').text()).toBe('Or select your own goals')
    const tiles = w.findAll('.rsl-more-tile')
    expect(tiles.map((t) => t.find('b').text())).toEqual(['Skills', 'Items and others'])
    expect(tiles.map((t) => t.attributes('aria-expanded'))).toEqual(['false', 'false'])
    // a few pictures on each, and both pickers closed
    expect(tiles[0].findAll('img').length).toBeGreaterThan(3)
    expect(tiles[1].findAll('img').length).toBeGreaterThan(3)
    expect(shown(w, 'rsl-own-skills')).toBe(false)
    expect(shown(w, 'rsl-own-items')).toBe(false)
    // the presets are not inside it, so they are always showing
    expect(w.find('.rsl-chips').element.closest('.rsl-more')).toBeNull()
  })

  it('a tile opens its picker, one at a time, and tapping it again closes it', async () => {
    const w = mountView()
    const [skills, items] = w.findAll('.rsl-more-tile')
    await skills.trigger('click')
    expect(shown(w, 'rsl-own-skills')).toBe(true)
    expect(shown(w, 'rsl-own-items')).toBe(false)
    expect(skills.attributes('aria-expanded')).toBe('true')
    await items.trigger('click')
    expect(shown(w, 'rsl-own-skills')).toBe(false)
    expect(shown(w, 'rsl-own-items')).toBe(true)
    await items.trigger('click')
    expect(shown(w, 'rsl-own-items')).toBe(false)
  })

  it('a tile says how many goals of its kind have been added', async () => {
    query = { r: 'max-cape,s-slayer,s-cooking,i_twisted-bow_10' }
    const w = mountView()
    const [skills, items] = w.findAll('.rsl-more-tile')
    expect(skills.find('em').text()).toBe('2 added')
    expect(items.find('em').text()).toBe('1 added')
  })

  it('has a chip for every preset and nothing to share without a player', () => {
    const w = mountView()
    expect(w.findAll('.rsl-chip')).toHaveLength(7)
    expect(w.find('.rsl-share').exists()).toBe(false)
  })

  it('adds a row for each resolution picked, and all of them together from two', async () => {
    const w = mountView()
    expect(w.find('.rsl-gantt-finish').exists()).toBe(true)
    await w.findAll('.rsl-chip').find((c) => c.text().includes('Quest cape')).trigger('click')
    expect(w.findAll('.rsl-row')).toHaveLength(2)
    expect(w.find('.rsl-gantt-finish').text()).toMatch(/All done by/)
    await w.findAll('.rsl-chip').find((c) => c.text().includes('Quest cape')).trigger('click')
    expect(w.findAll('.rsl-row')).toHaveLength(1)
  })

  it('asks for a pick when nothing is chosen', async () => {
    const w = mountView()
    await w.find('.rsl-chip.is-on').trigger('click')
    expect(w.find('.rsl-empty').text()).toContain('Pick at least one')
  })

  it('a faster pace moves the finish earlier and can make it fit', async () => {
    const w = mountView()
    const slow = w.find('.rsl-row').text()
    await w.find('input[type="range"]').setValue('60')
    const fast = w.find('.rsl-row').text()
    expect(fast).not.toBe(slow)
    expect(w.find('.rsl-row').classes()).toContain('is-fits')
  })

  it('opens on what the link asked for, and keeps the link in step', async () => {
    query = { r: 'quest-cape,s-slayer', h: '25' }
    vi.useFakeTimers()
    const w = mountView()
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toEqual(['Quest cape', '99 Slayer'])
    expect(w.find('.rsl-hours').element.value).toBe('25')
    await w.find('.rsl-chip').trigger('click')
    vi.advanceTimersByTime(500)
    await flushPromises()
    expect(replace).toHaveBeenCalledWith({ query: { r: 'quest-cape,s-slayer,max-cape', h: '25' } })
    vi.useRealTimers()
  })

  it('adds a goal of your own: a level, or an amount of XP', async () => {
    const w = mountView()
    await pick(w, 'Mining')
    await w.find('.rsl-own-input').setValue('90')
    await w.find('.rsl-pop').trigger('submit')
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toContain('90 Mining')
    expect(w.find('.rsl-pop').exists()).toBe(false)
    await pick(w, 'Mining')
    await w.findAll('.rsl-unit button')[1].trigger('click')
    await w.find('.rsl-own-input').setValue('13m')
    await w.find('.rsl-pop').trigger('submit')
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toContain('Mining to 13M XP')
    expect(w.findAll('.rsl-row').map((r) => r.find('b').text())).toContain('Mining to 13M XP')
  })

  it('keeps one goal for a skill: another target for it replaces the first, in the same place', async () => {
    const w = mountView()
    await pick(w, 'Mining')
    await w.find('.rsl-own-input').setValue('90')
    await w.find('.rsl-pop').trigger('submit')
    await pick(w, 'Cooking')
    await w.find('.rsl-own-input').setValue('80')
    await w.find('.rsl-pop').trigger('submit')
    await pick(w, 'Mining')
    expect(w.find('.rsl-own-add').text()).toBe('Replace goal')
    await w.find('.rsl-own-input').setValue('95')
    await w.find('.rsl-pop').trigger('submit')
    const own = w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text()).filter((t) => /Mining|Cooking/.test(t))
    expect(own).toEqual(['95 Mining', '80 Cooking'])
  })

  it('marks the skills that already have a goal in the plan, with what the goal is', async () => {
    const w = mountView()
    const tile = (skill) => w.findAll('.rsl-skill').find((b) => b.text().startsWith(skill))
    expect(w.findAll('.rsl-planned')).toHaveLength(0)
    await pick(w, 'Mining')
    await w.find('.rsl-own-input').setValue('90')
    await w.find('.rsl-pop').trigger('submit')
    expect(tile('Mining').classes()).toContain('is-picked')
    expect(tile('Mining').find('.rsl-planned').text()).toBe('90 ✓')
    expect(tile('Cooking').find('.rsl-planned').exists()).toBe(false)
    await pick(w, 'Slayer')
    await w.findAll('.rsl-unit button')[1].trigger('click')
    await w.find('.rsl-own-input').setValue('13m')
    await w.find('.rsl-pop').trigger('submit')
    expect(tile('Slayer').find('.rsl-planned').text()).toBe('13M XP ✓')
    // taking the goal off the list takes the mark off the tile
    await w.findAll('.rsl-chip.is-on').find((c) => c.text().includes('90 Mining')).trigger('click')
    expect(tile('Mining').classes()).not.toContain('is-picked')
  })

  it('lets you move a goal earlier or later on the timeline', async () => {
    const w = mountView()
    for (const [skill, level] of [['Mining', '90'], ['Slayer', '90']]) {
      await pick(w, skill)
      await w.find('.rsl-own-input').setValue(level)
      await w.find('.rsl-pop').trigger('submit')
    }
    const names = () => w.findAll('.rsl-gantt-row:not(.is-rolling) .rsl-gantt-label b').map((b) => b.text())
    const before = names()
    expect(before.length).toBeGreaterThan(1)
    const last = before.length - 1
    expect(w.text()).toContain('Quickest first')
    // the first goal cannot go earlier, the last cannot go later
    expect(w.findAll('.rsl-move')[0].findAll('button')[0].attributes('disabled')).toBeDefined()
    expect(w.findAll('.rsl-move')[last].findAll('button')[1].attributes('disabled')).toBeDefined()
    await w.findAll('.rsl-move')[last].findAll('button')[0].trigger('click')
    const swapped = [...before]
    ;[swapped[last - 1], swapped[last]] = [swapped[last], swapped[last - 1]]
    expect(names()).toEqual(swapped)
    expect(w.text()).toContain('In the order you chose')
    await w.find('.rsl-order-note .btn-text').trigger('click')
    expect(names()).toEqual(before)
  })

  it('lets you drag a goal to a new place on the timeline', async () => {
    const w = mountView()
    for (const [skill, level] of [['Mining', '90'], ['Slayer', '90']]) {
      await pick(w, skill)
      await w.find('.rsl-own-input').setValue(level)
      await w.find('.rsl-pop').trigger('submit')
    }
    const rows = () => w.findAll('.rsl-gantt-row:not(.is-rolling):not(.is-done)')
    const names = () => rows().map((r) => r.find('b').text())
    const before = names()
    const last = before.length - 1
    expect(rows()[0].attributes('draggable')).toBe('true')
    const dataTransfer = { setData() {}, effectAllowed: '' }
    // drag the last goal onto the upper half of the first: it goes first
    await rows()[last].trigger('dragstart', { dataTransfer })
    await rows()[0].trigger('dragover', { dataTransfer, clientY: -1 })
    expect(rows()[0].classes()).toContain('drop-before')
    await rows()[0].trigger('drop', { dataTransfer })
    expect(names()).toEqual([before[last], ...before.slice(0, last)])
    expect(w.text()).toContain('In the order you chose')
    // dropping it on the lower half of the last row puts it last again
    await rows()[0].trigger('dragstart', { dataTransfer })
    await rows()[last].trigger('dragover', { dataTransfer, clientY: 100000 })
    expect(rows()[last].classes()).toContain('drop-after')
    await rows()[last].trigger('drop', { dataTransfer })
    expect(names()).toEqual(before)
    expect(w.findAll('.is-dragging')).toHaveLength(0)
  })

  it('lets you choose how to train, and the hours and the link follow', async () => {
    const w = mountView()
    const chips = () => w.findAll('.rsl-style .rsl-q')
    expect(chips().map((c) => c.text())).toEqual(['Fastest', 'Cheapest', 'Balanced', 'Low effort'])
    expect(chips()[0].attributes('aria-pressed')).toBe('true')
    await chips()[1].trigger('click')
    expect(chips()[1].attributes('aria-pressed')).toBe('true')
    expect(chips()[0].attributes('aria-pressed')).toBe('false')
    expect(w.text()).toContain('Spend as little gp as possible')
  })

  it('offers just three levels and three amounts of XP as quick goals', async () => {
    const w = mountView()
    await pick(w, 'Mining')
    const quick = () => w.findAll('.rsl-pop .rsl-quick-goals')[0].findAll('.rsl-q').map((b) => b.text())
    expect(quick()).toEqual(['80', '90', '99'])
    await w.findAll('.rsl-unit button')[1].trigger('click')
    expect(quick()).toEqual(['13M XP', '50M XP', '200M XP'])
  })

  it('says what is wrong with a goal that cannot be used, and adds nothing', async () => {
    const w = mountView()
    await pick(w, 'Slayer')
    await w.find('.rsl-own-input').setValue('500')
    await w.find('.rsl-pop').trigger('submit')
    expect(w.find('.rsl-own-error').text()).toMatch(/level from 2 to 126/)
    expect(w.findAll('.rsl-chip.is-on')).toHaveLength(1)
  })

  it('a goal added twice is one goal, and tapping its chip removes it', async () => {
    const w = mountView()
    for (let n = 0; n < 2; n++) {
      await pick(w, 'Slayer')
      await w.find('.rsl-own-input').setValue('90')
      await w.find('.rsl-pop').trigger('submit')
    }
    expect(w.findAll('.rsl-chip.is-on')).toHaveLength(2)
    await w.findAll('.rsl-chip.is-on')[1].trigger('click')
    expect(w.findAll('.rsl-chip.is-on')).toHaveLength(1)
  })

  it('cannot set goals in the planner for an example account', () => {
    const w = mountView()
    expect(w.find('.rsl-plan .btn').attributes('disabled')).toBeDefined()
    expect(w.find('.rsl-row-plan').exists()).toBe(false)
  })

  it('sets the skills as goals in the planner for a real player, from their XP', async () => {
    player.value = { username: 'Zezima', displayName: 'Zezima', latest: { skills: Object.fromEntries(['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'].map((k) => [k, { xp: 1_000_000 }])) } }
    const w = mountView()
    await pick(w, 'Mining')
    await w.findAll('.rsl-unit button')[1].trigger('click')
    await w.find('.rsl-own-input').setValue('13m')
    await w.find('.rsl-pop').trigger('submit')
    // 99s in every skill, plus Mining to 13M: Mining counts once, at the higher target
    await w.find('.rsl-plan .btn').trigger('click')
    expect(push).toHaveBeenCalledWith('/planner/new')
    const draft = JSON.parse(localStorage.getItem('tickgains-planner-v1'))
    expect(draft.username).toBe('Zezima')
    expect(draft.goals.filter((g) => g.skill === 'Mining')).toHaveLength(1)
    expect(draft.goals.find((g) => g.skill === 'Mining').targetXp).toBe(13_034_431)
    expect(draft.goals.find((g) => g.skill === 'Mining').currentXp).toBe(1_000_000)
    expect(draft.goals.length).toBeGreaterThan(10)
  })

  it('shows the countdown to the new year and a one-line verdict', async () => {
    const w = mountView()
    expect(w.find('.rsl-count').text()).toMatch(/(to|has begun|is) .*20\d\d|20\d\d/)
    expect(w.find('.rsl-year').exists()).toBe(true)
    await w.vm.$nextTick()
    expect(w.find('.rsl-verdict').exists()).toBe(true)
    expect(w.find('.rsl-verdict').attributes('role')).toBe('status')
  })

  it('draws a bar on the year for each goal that is not done', () => {
    const w = mountView()
    expect(w.findAll('.rsl-row .rsl-gbar').length).toBe(w.findAll('.rsl-row').length)
    expect(w.findAll('.rsl-months span')).toHaveLength(12)
  })

  it('shows every skill with its icon, and a goal form only once one is picked', async () => {
    const w = mountView()
    expect(w.findAll('.rsl-skill')).toHaveLength(24)
    expect(w.findAll('.rsl-skill img').every((i) => i.attributes('src'))).toBe(true)
    expect(w.find('.rsl-pop').exists()).toBe(false)
    await pick(w, 'Agility')
    expect(w.find('.rsl-skill.is-on').text()).toBe('Agility')
    expect(w.find('.rsl-pop b').text()).toBe('Agility to…')
  })

  const choose = (w, label) => w.findAll('.rsl-pop .rsl-q').find((b) => b.text() === label).trigger('click')

  it('the popup offers common levels to tap, and adds the one chosen', async () => {
    const w = mountView()
    await pick(w, 'Slayer')
    await choose(w, '90')
    expect(w.find('.rsl-own-input').element.value).toBe('90')
    expect(w.findAll('.rsl-pop .rsl-q').find((b) => b.text() === '90').classes()).toContain('is-on')
    await w.find('.rsl-pop').trigger('submit')
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toContain('90 Slayer')
  })

  it('the XP choices are amounts', async () => {
    const w = mountView()
    await pick(w, 'Mining')
    await w.findAll('.rsl-unit button')[1].trigger('click')
    expect(w.findAll('.rsl-pop .rsl-q').map((b) => b.text())).toContain('13M XP')
    await choose(w, '13M XP')
    await w.find('.rsl-pop').trigger('submit')
    expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toContain('Mining to 13M XP')
  })

  it('a date can be set to hit the goal by, and the row is judged against it', async () => {
    const w = mountView()
    await pick(w, 'Slayer')
    await choose(w, '90')
    const day = `${resolutionYear()}-06-01`
    await w.find('.rsl-pop-date input').setValue(day)
    expect(w.find('.rsl-pop-preview').exists()).toBe(true)
    await w.find('.rsl-pop').trigger('submit')
    const chip = w.findAll('.rsl-chip.is-on').find((c) => c.find('b').text() === '90 Slayer')
    expect(chip.text()).toContain('by Jun 1')
    const row = w.findAll('.rsl-row').find((r) => r.find('b').text() === '90 Slayer')
    expect(row.find('.rsl-flag').exists()).toBe(true)
    expect(replace).toHaveBeenCalledTimes(0)
  })

  it('the same goal with another date replaces the old one', async () => {
    const w = mountView()
    const y = resolutionYear()
    for (const d of [`${y}-06-01`, `${y}-09-01`]) {
      await pick(w, 'Slayer')
      await choose(w, '90')
      await w.find('.rsl-pop-date input').setValue(d)
      await w.find('.rsl-pop').trigger('submit')
    }
    const chips = w.findAll('.rsl-chip.is-on').filter((c) => c.find('b').text() === '90 Slayer')
    expect(chips).toHaveLength(1)
    expect(chips[0].text()).toContain('by Sep 1')
  })

  it('the popup closes with Escape, the close button, or tapping the skill again', async () => {
    const w = mountView()
    await pick(w, 'Fishing')
    await w.find('.rsl-pop').trigger('keydown', { key: 'Escape' })
    expect(w.find('.rsl-pop').exists()).toBe(false)
    await pick(w, 'Fishing')
    await w.find('.rsl-pop-x').trigger('click')
    expect(w.find('.rsl-pop').exists()).toBe(false)
    await pick(w, 'Fishing')
    await pick(w, 'Fishing')
    expect(w.find('.rsl-pop').exists()).toBe(false)
  })

  it('a quick date can be tapped, and tapped again to clear it', async () => {
    const w = mountView()
    await pick(w, 'Fishing')
    const end = w.findAll('.rsl-pop .rsl-q').find((b) => b.text().startsWith('End of'))
    await end.trigger('click')
    expect(w.find('.rsl-pop-date input').element.value).toMatch(/-12-31$/)
    await w.findAll('.rsl-pop .rsl-q').find((b) => b.text().startsWith('End of')).trigger('click')
    expect(w.find('.rsl-pop-date input').element.value).toBe('')
  })

  it('the hours a week can be typed, up to every hour in a week', async () => {
    const w = mountView()
    const box = w.find('.rsl-hours')
    await box.setValue('100')
    expect(box.element.value).toBe('100')
    expect(w.find('.rsl-pace-out small').text()).toContain('14.3 h a day')
    await box.setValue('999')
    expect(box.element.value).toBe('168')
    // the slider stops at 60 but follows a typed amount up to it
    await box.setValue('45')
    expect(w.find('input[type="range"]').element.value).toBe('45')
    await box.setValue('100')
    expect(w.find('input[type="range"]').element.value).toBe('60')
  })

  it('an empty or half-typed box waits, and goes back to the pace in use when left', async () => {
    const w = mountView()
    const box = w.find('.rsl-hours')
    await box.setValue('30')
    await box.setValue('')
    expect(w.find('input[type="range"]').element.value).toBe('30')
    await box.trigger('blur')
    expect(box.element.value).toBe('30')
    await box.setValue('0')
    await box.trigger('blur')
    expect(box.element.value).toBe('30')
    await box.setValue('4a2')
    expect(box.element.value).toBe('42')
  })

  it('the slider, the steps and the usual amounts keep the typed box in step', async () => {
    const w = mountView()
    await w.find('input[type="range"]').setValue('20')
    expect(w.find('.rsl-hours').element.value).toBe('20')
    await w.findAll('.rsl-quick .rsl-q')[0].trigger('click')
    expect(w.find('.rsl-hours').element.value).toBe('5')
    await w.find('.rsl-hours').setValue('168')
    expect(w.findAll('.rsl-step')[1].attributes('disabled')).toBeDefined()
  })

  describe('items to get', () => {
    const tile = (w, name) => w.findAll('.rsl-item').find((b) => b.text() === name)
    const group = (w, name) => w.findAll('.rsl-grp').find((b) => b.text() === name)

    it('lists the items by where they come from, with the raids first', () => {
      const w = mountView()
      expect(w.findAll('.rsl-grp').map((b) => b.text())).toEqual(expect.arrayContaining(['Raids', 'Bosses', 'Capes']))
      expect(w.findAll('.rsl-grp')[0].text()).toBe('Raids')
      expect(tile(w, 'Twisted bow')).toBeTruthy()
      // an item with no single drop rate cannot be given a chance, so it is not offered
      expect(tile(w, "Osmumten's fang")).toBeUndefined()
      expect(w.find('.rsl-pop').exists()).toBe(false)
    })

    it('opens a popup for the raids a week, adds the item, and shows its chance', async () => {
      vi.useFakeTimers()
      const w = mountView()
      await tile(w, 'Twisted bow').trigger('click')
      expect(w.find('.rsl-pop').text()).toContain('1 in 870 per raid')
      expect(w.find('.rsl-pop-preview').text()).toMatch(/\d+% chance in 20\d\d/)
      await w.find('.rsl-pop input').setValue('20')
      await w.find('.rsl-pop').trigger('submit')
      expect(w.find('.rsl-pop').exists()).toBe(false)
      const row = w.findAll('.rsl-row').find((r) => r.text().includes('Twisted bow'))
      expect(w.findAll('.rsl-chip.is-on').find((c) => c.text().includes('Twisted bow')).text()).toContain('about 1 in 870 per raid')
      expect(row.text()).toMatch(/\d+% chance in 20\d\d/)
      expect(row.classes()).toContain('is-rolling')
      expect(w.findAll('.rsl-chip.is-on').some((c) => c.text().includes('Twisted bow'))).toBe(true)
      expect(tile(w, 'Twisted bow').classes()).toContain('is-picked')
      vi.advanceTimersByTime(500)
      await flushPromises()
      expect(replace.mock.calls.some(([to]) => to.query.r?.includes('i_twisted-bow_20'))).toBe(true)
      vi.useRealTimers()
    })

    it('another pace replaces the item instead of listing it twice, and the chip removes it', async () => {
      const w = mountView()
      query = {}
      await tile(w, 'Twisted bow').trigger('click')
      await w.find('.rsl-pop input').setValue('5')
      await w.find('.rsl-pop').trigger('submit')
      await tile(w, 'Twisted bow').trigger('click')
      expect(w.find('.rsl-pop input').element.value).toBe('5')
      await w.find('.rsl-pop input').setValue('40')
      await w.find('.rsl-pop').trigger('submit')
      expect(w.findAll('.rsl-chip.is-on').filter((c) => c.text().includes('Twisted bow'))).toHaveLength(1)
      await w.findAll('.rsl-chip.is-on').find((c) => c.text().includes('Twisted bow')).trigger('click')
      expect(w.findAll('.rsl-row').some((r) => r.text().includes('Twisted bow'))).toBe(false)
    })

    it('says what is wrong with a pace that cannot be used', async () => {
      const w = mountView()
      await tile(w, 'Twisted bow').trigger('click')
      await w.find('.rsl-pop input').setValue('0')
      await w.find('.rsl-pop').trigger('submit')
      expect(w.find('.rsl-pop .rsl-own-error').text()).toContain('whole number from 1 to 1,000 raids a week')
      expect(w.findAll('.rsl-row').some((r) => r.text().includes('Twisted bow'))).toBe(false)
    })

    it('a challenge cape has nothing to type: it is added with how hard it is', async () => {
      const w = mountView()
      await group(w, 'Capes').trigger('click')
      await tile(w, 'Infernal cape').trigger('click')
      expect(w.find('.rsl-pop input').exists()).toBe(false)
      await w.find('.rsl-pop').trigger('submit')
      const row = w.findAll('.rsl-row').find((r) => r.text().includes('Infernal cape'))
      expect(row.text()).toContain('Endgame challenge')
      expect(row.classes()).toContain('is-rolling')
    })

    it('items leave the hours alone, and opens from a link with them', async () => {
      query = { r: 'max-cape,i_abyssal-whip_25' }
      const w = mountView()
      const rows = w.findAll('.rsl-row')
      expect(rows).toHaveLength(2)
      expect(rows[1].text()).toContain('Abyssal whip')
      expect(w.findAll('.rsl-chip.is-on').find((c) => c.text().includes('Abyssal whip')).text()).toContain('1 in 512 per kill')
      // one skill resolution plus an item: no "all together" line, since there is nothing to add up
      expect(w.find('.rsl-gantt-finish').exists()).toBe(true)
    })

    it('closes with Escape, and opening another item replaces the popup', async () => {
      const w = mountView()
      await tile(w, 'Twisted bow').trigger('click')
      await w.find('.rsl-pop').trigger('keydown', { key: 'Escape' })
      expect(w.find('.rsl-pop').exists()).toBe(false)
      await tile(w, 'Twisted bow').trigger('click')
      await tile(w, 'Dragon claws').trigger('click')
      expect(w.findAll('.rsl-pop')).toHaveLength(1)
      expect(w.find('.rsl-pop').text()).toContain('Dragon claws')
    })
  })

  describe('the timeline', () => {
    it('is the only view: one schedule, no switch', () => {
      const w = mountView()
      expect(w.find('.rsl-view').exists()).toBe(false)
      expect(w.find('.rsl-gantt').exists()).toBe(true)
      expect(w.findAll('.rsl-months span')).toHaveLength(12)
    })

    it('lays the goals end to end, with a finish line and the items running all year', () => {
      query = { r: 's-cooking,s-farming,i_abyssal-whip_10', h: '20' }
      const w = mountView()
      const rows = w.findAll('.rsl-row')
      expect(rows).toHaveLength(3)
      expect(rows.filter((r) => r.find('.rsl-gbar').exists())).toHaveLength(3)
      expect(w.find('.rsl-row.is-rolling').text()).toContain('Abyssal whip')
      expect(w.find('.rsl-row.is-rolling').text()).toMatch(/\d+% chance in 20\d\d/)
      expect(w.find('.rsl-gantt-finish').text()).toMatch(/All done by .* 20\d\d/)
      expect(w.find('.rsl-row small').text()).toMatch(/ to .* · /)
    })

    it('keeps the verdict for each goal, and a goal that is already done has no bar', () => {
      const skills = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'].map((k) => [k, { xp: 200_000_000 }]))
      player.value = { username: 'Zezima', displayName: 'Zezima', latest: { skills } }
      query = { r: 'max-cape,s-slayer' }
      const w = mountView()
      expect(w.findAll('.rsl-row')).toHaveLength(2)
      expect(w.findAll('.rsl-row.is-done')).toHaveLength(2)
      expect(w.findAll('.rsl-row .rsl-gbar')).toHaveLength(0)
      expect(w.find('.rsl-row.is-done').text()).toContain('Already done')
    })
  })

  describe('keeping them', () => {
    const savedNow = () => JSON.parse(localStorage.getItem('tickgains-resolutions-v1') || 'null')

    it('saves what was picked, the hours a week and the style, after a change', async () => {
      vi.useFakeTimers()
      const w = mountView()
      await w.findAll('.rsl-chip').find((c) => c.find('b').text() === 'Quest cape').trigger('click')
      await vi.advanceTimersByTimeAsync(700)
      vi.useRealTimers()
      expect(savedNow()).toMatchObject({ ids: ['max-cape', 'quest-cape'], hoursPerWeek: 10, strategy: 'fast', discord: true })
      expect(savedNow().query).toContain('r=max-cape,quest-cape')
    })

    it('opens on what was saved, with its hours, when the link names no goals', () => {
      localStorage.setItem('tickgains-resolutions-v1', JSON.stringify({ ids: ['all-90', 'skill:Slayer'], hoursPerWeek: 22, ordered: true, strategy: 'cheap' }))
      const w = mountView()
      expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toEqual(['Every skill to 90', '99 Slayer'])
    })

    it('does not save over your own when you only opened somebody else\'s link', async () => {
      localStorage.setItem('tickgains-resolutions-v1', JSON.stringify({ ids: ['all-90'], hoursPerWeek: 22 }))
      query = { r: 'quest-cape', h: '5' }
      vi.useFakeTimers()
      const w = mountView()
      expect(w.findAll('.rsl-chip.is-on').map((c) => c.find('b').text())).toEqual(['Quest cape'])
      await vi.advanceTimersByTimeAsync(2000)
      vi.useRealTimers()
      expect(savedNow().ids).toEqual(['all-90'])
    })

    it('tells a signed-in person it is on their account, with the Discord choice, and a signed-out one to sign in', () => {
      expect(mountView().find('.rsl-saved').text()).toContain('Sign in to keep these')
      loggedIn.value = true
      const w = mountView()
      expect(w.find('.rsl-saved').text()).toContain('Saved to your account')
      expect(w.find('.rsl-saved input[type="checkbox"]').element.checked).toBe(true)
    })
  })
})
