// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { computed, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import MyPlayerPicker from '@/components/MyPlayerPicker.vue'
import MyPlayerBar from '@/components/MyPlayerBar.vue'

const auth = { ready: ref(true), loggedIn: ref(false), profilesReady: ref(true) }
const state = { profiles: ref([]), ownName: ref(''), choose: vi.fn() }
const store = { players: [], loadPlayer: vi.fn(), addPlayer: vi.fn() }
vi.mock('@/stores/players', () => ({ usePlayersStore: () => store }))
vi.mock('@/composables/useMyPlayer', () => ({
  useMyPlayer: () => ({
    ownName: state.ownName,
    profiles: state.profiles,
    hasClaims: computed(() => state.profiles.value.length > 0),
    selectedProfile: computed(() => state.profiles.value[0]),
    defaultProfileChoice: computed(() => state.profiles.value[0]),
    choose: state.choose,
  }),
}))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn(), useRecentPlayers: () => ({ options: ref([]), ensureLoaded: vi.fn() }) }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn().mockResolvedValue([]) } }))
vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'home', fullPath: '/' }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => auth }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const stubs = { PlayerAvatar: true, PlayerSuggestRow: true }
let wrapper
beforeEach(() => {
  vi.clearAllMocks()
  state.profiles.value = []
  state.ownName.value = ''
  store.players = []
})
afterEach(() => wrapper?.unmount())

describe('the My player picker', () => {
  it('adds a name we do not track yet, makes it yours and hands it to the page', async () => {
    store.addPlayer.mockImplementation(async (n) => store.players.push({ username: n, displayName: 'Zed' }))
    wrapper = mount(MyPlayerPicker, { global: { stubs } })
    await wrapper.find('input').setValue('zed')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(store.addPlayer).toHaveBeenCalledWith('zed')
    expect(state.choose).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Zed' }))
    expect(wrapper.emitted('pick')[0][0].displayName).toBe('Zed')
    expect(wrapper.emitted('close')).toBeTruthy()
  })

  it('turns a bad name away without choosing anyone', async () => {
    wrapper = mount(MyPlayerPicker, { global: { stubs } })
    await wrapper.find('input').setValue('far too long a name')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(state.choose).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('lists claimed profiles for an account that owns some, and chooses one', async () => {
    state.profiles.value = [{ username: 'a', displayName: 'Alpha' }, { username: 'b', displayName: 'Beta' }]
    wrapper = mount(MyPlayerPicker, { global: { stubs } })
    expect(wrapper.find('input').exists()).toBe(false)
    await wrapper.findAll('.mpp-row')[1].trigger('click')
    await flushPromises()
    expect(state.choose).toHaveBeenCalledWith(expect.objectContaining({ username: 'b' }))
  })

  it('offers "Look up someone else" unless told not to', async () => {
    wrapper = mount(MyPlayerPicker, { global: { stubs } })
    await wrapper.find('.mpp-other').trigger('click')
    expect(wrapper.emitted('other')).toBeTruthy()
    wrapper.unmount()
    wrapper = mount(MyPlayerPicker, { props: { showOther: false }, global: { stubs } })
    expect(wrapper.find('.mpp-other').exists()).toBe(false)
  })
})

describe('the player bar under the header', () => {
  const make = () => mount(MyPlayerBar, { global: { stubs: { ...stubs, MyPlayerPicker: true, RouterLink: { template: '<a><slot /></a>' } } } })
  it('says who you are browsing as and invites a visitor to sign up', async () => {
    state.ownName.value = 'Zed'
    wrapper = make()
    expect(wrapper.find('.mpb-text').text()).toBe('Browsing as Zed')
    expect(wrapper.find('.mpb-cta').text()).toContain('Claim Zed')
    await wrapper.find('.mpb-change').trigger('click')
    expect(wrapper.findComponent({ name: 'MyPlayerPicker' }).exists()).toBe(true)
  })
  it('asks for a player when none is set, and offers to claim once signed in', async () => {
    wrapper = make()
    expect(wrapper.find('.mpb-change').text()).toBe('Set your player')
    wrapper.unmount()
    auth.loggedIn.value = true
    state.ownName.value = 'Zed'
    wrapper = make()
    expect(wrapper.find('.mpb-cta').text()).toContain('Claim Zed')
    auth.loggedIn.value = false
  })
  it('is hidden for someone who owns profiles', () => {
    state.profiles.value = [{ username: 'a', displayName: 'Alpha' }]
    wrapper = make()
    expect(wrapper.find('.mpb').exists()).toBe(false)
  })
})
