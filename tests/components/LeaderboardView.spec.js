// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LeaderboardView from '../../src/views/LeaderboardView.vue'
import { resetFriends } from '../../src/composables/useFriends'

const route = { name: 'leaderboard', fullPath: '/leaderboard', params: {}, query: {} }
const replace = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ replace }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', async () => {
  const { ref } = await import('vue')
  return { useAuth: () => ({ profiles: ref([{ username: 'Carl' }]), selectedProfile: ref({ username: 'Carl' }), profilesReady: ref(true) }) }
})
const player = (id, username, xp, extra = {}) => ({ id, username, displayName: username, overallXp: id * 1000, overallLevel: 1000 + id, gains: xp ? { day: { xp, topSkill: 'Mining' } } : {}, ...extra })
const players = [player(1, 'Alice', 9000), player(2, 'Bob', 7000, { accountType: 'ironman' }), player(3, 'Carl', 5000), player(4, 'Dina', 3000, { accountType: 'ultimate', build: 'skiller' }), player(5, 'Eve', 0)]
// The friends of the viewer (Carl): nobody unless a test says so.
const friendList = vi.hoisted(() => ({ friends: [] }))
vi.mock('@/api/friends', () => ({
  friendsApi: { list: vi.fn(async () => ({ me: { username: 'Carl' }, requests: { incoming: [], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: friendList.friends })) },
}))
vi.mock('@/api/players', () => ({
  playersApi: {
    discover: vi.fn(async () => ({ generatedAt: new Date().toISOString(), players })),
    activityBoards: vi.fn(async () => ({ activities: [{ name: 'Zulrah', players: 2 }, { name: 'Clue Scrolls (all)', players: 1 }] })),
    activityBoard: vi.fn(async (name) => ({ name, players: name === 'Zulrah' ? { 5: 300, 1: 20 } : { 2: 12 } })),
    discoverSkill: vi.fn(async (skill) => ({ skill, players: {} })),
    search: vi.fn(async () => []),
  },
}))

describe('LeaderboardView', () => {
  let w
  async function open(query = {}) {
    route.query = query
    setActivePinia(createPinia())
    w = mount(LeaderboardView, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true, BoardNameBox: true } } })
    await flushPromises()
    return w
  }
  // Names in board order, first place first.
  const names = () => w.findAll('.lb-champ .lb-name, .lb-rows:not(.dash-sk) .lb-name').map((n) => n.text())
  const press = async (selector) => {
    await w.find(selector).trigger('click')
    await flushPromises()
  }
  beforeEach(() => {
    localStorage.clear()
    replace.mockClear()
    friendList.friends = []
    resetFriends()
  })
  afterEach(() => w?.unmount())

  it('puts first place at the top of the one list, keeps those with nothing folded away, and says where you are', async () => {
    await open()
    expect(w.find('.lb-champ .lb-name').text()).toBe('Alice')
    expect(w.find('.lb-champ-figure').text()).toContain('2K XP ahead')
    // Nothing stands between first and second.
    expect(w.findAll('.lb-rows > li').map((li) => li.attributes('data-user')).slice(0, 2)).toEqual(['alice', 'bob'])
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina'])
    expect(w.find('.lb-foot').text()).toBe('Show the 1 with nothing yet')
    expect(w.find('.lb-place').text()).toContain('#3')
    expect(w.find('.lb-place').text()).toContain('2K XP behind Bob')
    await press('.lb-foot button')
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina', 'Eve'])
  })

  it('ranks within the accounts chosen and keeps the choice in the address', async () => {
    await open()
    await press('[data-filter="type-iron"]')
    expect(names()).toEqual(['Bob', 'Dina'])
    expect(w.find('.lb-champ-name > small').text()).toBe('Leading ironmen')
    expect(w.find('[data-word="type"]').text()).toBe('ironmen')
    expect(w.find('.lb-place').text()).toContain('You are not in this group')
    expect(replace).toHaveBeenLastCalledWith({ query: { mode: 'gains', skill: 'Overall', period: 'day', type: 'iron' } })
    await press('[data-filter="build-skiller"]')
    expect(names()).toEqual(['Dina'])
    await press('[data-filter="type-group"]')
    expect(w.find('.lb-empty').text()).toContain('Group ironman has no hiscores of its own')
    await press('.lb-empty button')
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina'])
  })

  it('opens a shared board with its player picked out', async () => {
    await open({ mode: 'level', type: 'regular', u: 'alice' })
    expect(names()).toEqual(['Eve', 'Carl', 'Alice'])
    expect(w.find('.lb-me').attributes('data-user')).toBe('alice')
    expect(w.find('.lb-place').text()).toContain('Alice')
  })

  it('changes the board from the words of its headline', async () => {
    await open()
    const sentence = () => w.find('.lb-sentence').text().replace(/\s+/g, ' ')
    expect(sentence()).toBe('Most XP gained in all skills today')
    await press('[data-word="metric"]')
    await press('[data-option="level"]')
    expect(sentence()).toBe('Highest total level')
    expect(names()[0]).toBe('Eve')
    await press('[data-word="build"]')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('.lbw-panel').exists()).toBe(false)
  })

  it('shows who leads each kind beside the board', async () => {
    await open()
    expect(w.find('[data-filter="type-ultimate"]').text()).toContain('Dina')
    expect(w.find('[data-filter="build-skiller"]').text()).toContain('+3K')
    expect(w.find('[data-filter="type-group"]').text()).toContain('Nobody yet')
  })

  it('ranks a boss from its own scores', async () => {
    await open({ mode: 'boss', activity: 'Zulrah' })
    expect(w.find('.lb-board').attributes('aria-label')).toBe('Zulrah kill count')
    expect(names()).toEqual(['Eve', 'Alice'])
    expect(w.find('.lb-champ-figure strong').text()).toBe('300 KC')
    await press('[data-word="activity"]')
    expect(w.findAll('.lbw-item').map((o) => o.text())).toEqual(['All clues', 'Zulrah'])
    await w.find('.lbw-search').setValue('clu')
    expect(w.findAll('.lbw-item').map((o) => o.text())).toEqual(['All clues'])
    await press('[data-option="Clue Scrolls (all)"]')
    expect(w.find('.lbw-panel').exists()).toBe(false)
    expect(names()).toEqual(['Bob'])
  })

  it('opens on clues when the address names no activity', async () => {
    await open({ mode: 'boss' })
    expect(w.find('.lb-board').attributes('aria-label')).toBe('All clues')
    expect(names()).toEqual(['Bob'])
  })

  it('narrows the board to you and your friends, only for an account that has friends', async () => {
    await open()
    expect(w.find('[data-word="circle"]').exists()).toBe(false)
    w.unmount()

    friendList.friends = [{ username: 'Alice' }, { username: 'Dina' }]
    resetFriends()
    await open()
    expect(w.find('[data-word="circle"]').text()).toBe('everyone')
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina'])
    await press('[data-word="circle"]')
    expect(w.findAll('.lbw-item').map((o) => o.text())).toEqual(['Everyone5', 'You and your friends3'])
    await press('[data-option="friends"]')
    expect(w.find('[data-word="circle"]').text()).toBe('you and your friends')
    expect(names()).toEqual(['Alice', 'Carl', 'Dina'])
    expect(w.find('.lb-champ-name > small').text()).toBe('Leading you and your friends')
    // Ranks and the list beside the board are within the friends too.
    expect(w.find('.lb-place').text()).toContain('#2')
    // Bob is an ironman too, but not a friend: only Dina counts here.
    expect(w.find('[data-filter="type-iron"]').text()).toBe('Ironman1Dina+3K')
    expect(replace).toHaveBeenLastCalledWith({ query: { mode: 'gains', skill: 'Overall', period: 'day', who: 'friends' } })
    // Show everyone undoes it along with the other choices.
    await press('[data-filter="type-group"]')
    expect(w.find('.lb-empty').text()).toContain('None of you or your friends are in this group yet.')
    await press('.lb-empty button')
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina'])
  })

  it('opens on your friends from a shared link, and ignores the link for someone with no friends', async () => {
    friendList.friends = [{ username: 'Bob' }]
    await open({ who: 'friends' })
    expect(names()).toEqual(['Bob', 'Carl'])
    w.unmount()

    friendList.friends = []
    resetFriends()
    replace.mockClear()
    await open({ who: 'friends' })
    expect(names()).toEqual(['Alice', 'Bob', 'Carl', 'Dina'])
    expect(replace.mock.calls.some(([to]) => to.query.who)).toBe(false)
  })
})
