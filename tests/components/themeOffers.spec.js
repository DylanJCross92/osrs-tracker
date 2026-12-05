// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'

const api = vi.hoisted(() => ({ save: vi.fn(async (u, p) => ({ theme: p.theme })) }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: api }))
vi.mock('@/api/players', () => ({ playersApi: {} }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', async () => {
  const { ref: r } = await import('vue')
  return { useAuth: () => ({ loggedIn: r(false) }), authReady: () => Promise.resolve() }
})

import ProfileCelebrations from '@/components/profile/ProfileCelebrations.vue'
import { useThemeDressing } from '@/composables/useThemeDressing'
import { track } from '@/utils/analytics'
import { forgetTryClaim, rememberTryClaim, tryClaim } from '@/utils/themeTryOn'

let mounted
/** A profile page's theme side, with what the page has read so far. */
async function dress({ claim = { claimed: false, mine: 'none' }, theme = null, query = {} } = {}) {
  const state = {
    player: ref({ username: 'zezima' }),
    claim: ref(claim),
    claimFor: ref('zezima'),
    page: ref({ theme }),
    pageFor: ref('zezima'),
    claimOpen: ref(false),
  }
  const route = reactive({ query })
  const router = { replace: vi.fn(({ query: q }) => (route.query = q)) }
  const openClaim = vi.fn(() => (state.claimOpen.value = true))
  const showToast = vi.fn()
  let dressing
  const Page = defineComponent({ setup: () => ((dressing = useThemeDressing({ ...state, hasOwnProfile: computed(() => false), route, router, openClaim, showToast })), () => h('div')) })
  mounted?.unmount()
  mounted = mount(Page)
  await flushPromises()
  return { ...state, route, router, openClaim, showToast, dressing }
}

describe('ways into the themes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('opens from a link, once, on the theme it names', async () => {
    const s = await dress({ query: { themes: 'firekeeper', tab: 'stats' } })
    expect(s.dressing.themeOpen.value).toBe(true)
    expect(s.dressing.themeStart.value).toBe('firekeeper')
    expect(s.dressing.themeMode.value).toBe('try')
    expect(s.route.query).toEqual({ tab: 'stats' })
    expect(track).toHaveBeenCalledWith('theme_try_open', { from: 'link', has_claim: false })
  })

  it('stays shut on a profile claimed by someone else, and for a profile still being read', async () => {
    const taken = await dress({ claim: { claimed: true, mine: 'none' }, query: { themes: '1' } })
    expect(taken.dressing.themeOpen.value).toBe(false)
    expect(taken.route.query).toEqual({})
    const s = await dress()
    s.claimFor.value = 'lynx'
    s.dressing.openThemes()
    expect(s.dressing.themeOpen.value).toBe(false)
  })

  it('keeps the try-on on the page through the claim, and puts it back when the claim is closed', async () => {
    const s = await dress()
    s.dressing.openThemes()
    s.dressing.previewTheme('skill99:Mining')
    s.dressing.claimFromTry({ theme: 'skill99:Mining', picked: 'skill99:Mining' })
    expect(s.openClaim).toHaveBeenCalled()
    expect(s.dressing.themeOpen.value).toBe(false)
    expect(s.dressing.themePreview.value).toBe('skill99:Mining')
    expect(tryClaim('Zezima').theme).toBe('skill99:Mining')
    expect(track).toHaveBeenCalledWith('theme_try_claim', { theme: 'skill99:Mining', locked: false })
    await flushPromises()
    s.claimOpen.value = false
    await flushPromises()
    expect(s.dressing.themePreview.value).toBe(null)
  })

  it('puts the kept theme on once the profile is theirs, unless they have chosen one', async () => {
    rememberTryClaim('zezima', 'skill99:Mining')
    const waiting = await dress({ claim: { claimed: false, mine: 'pending' } })
    expect(api.save).not.toHaveBeenCalled()
    waiting.claim.value = { claimed: true, mine: 'owner' }
    await flushPromises()
    expect(api.save).toHaveBeenCalledWith('zezima', { theme: 'skill99:Mining' })
    expect(waiting.page.value.theme).toBe('skill99:Mining')
    expect(waiting.showToast).toHaveBeenCalledWith('Your Mining cape theme is on.')
    expect(tryClaim('zezima')).toBe(null)

    api.save.mockClear()
    rememberTryClaim('zezima', 'skill99:Mining')
    await dress({ claim: { claimed: true, mine: 'owner' }, theme: 'plum' })
    expect(api.save).not.toHaveBeenCalled()
    expect(tryClaim('zezima')).toBe(null)
  })

  it('forgets a claim from a try-on after a month', () => {
    rememberTryClaim('Zezima', '', 0)
    expect(tryClaim('zezima', 86_400_000)).toEqual({ theme: '', at: 0 })
    expect(tryClaim('zezima', 31 * 86_400_000)).toBe(null)
    rememberTryClaim('zezima', 'plum')
    forgetTryClaim('ZEZIMA')
    expect(tryClaim('zezima')).toBe(null)
  })
})

describe('the “new” tip under the Theme button', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
    vi.clearAllMocks()
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('shows once in a browser, and goes when it is used', async () => {
    const first = await dress()
    expect(first.dressing.themeTip.value).toBe(true)
    first.dressing.openThemes('', 'tip')
    expect(first.dressing.themeTip.value).toBe(false)
    first.dressing.themeOpen.value = false
    expect(first.dressing.themeTip.value).toBe(false)
    expect((await dress()).dressing.themeTip.value).toBe(false)
  })

  it('stays through the claim being read again, and goes with the profile or when closed', async () => {
    const s = await dress()
    s.claim.value = null
    await flushPromises()
    expect(s.dressing.themeTip.value).toBe(false)
    s.claim.value = { claimed: false, mine: 'none' }
    await flushPromises()
    expect(s.dressing.themeTip.value).toBe(true)
    s.dressing.closeThemeTip()
    expect(s.dressing.themeTip.value).toBe(false)
  })

  it('is not spent on a profile with no Theme button, nor shown to an owner already wearing one, nor after themes stop being news', async () => {
    expect((await dress({ claim: { claimed: true, mine: 'none' } })).dressing.themeTip.value).toBe(false)
    expect((await dress()).dressing.themeTip.value).toBe(true)
    localStorage.clear()
    expect((await dress({ claim: { claimed: true, mine: 'owner' }, theme: 'plum' })).dressing.themeTip.value).toBe(false)
    localStorage.clear()
    vi.setSystemTime(new Date('2027-01-09T12:00:00Z'))
    expect((await dress()).dressing.themeTip.value).toBe(false)
  })
})

describe('offering a theme with the congratulations', () => {
  const at = new Date().toISOString()
  const ninetyNine = (skill) => ({ type: 'skill_level', skill, value: 99, title: `99 ${skill}`, occurredAt: at, cheers: 0, seen: true })
  const show = (celebrations, canTheme = true) => {
    sessionStorage.setItem('tickgains-congrats-played', JSON.stringify(celebrations.map((c) => `1:${c.type}:${c.skill}:${c.value}`)))
    return mount(ProfileCelebrations, { props: { playerId: 1, name: 'Zezima', celebrations, canTheme }, global: { stubs: { Level99Modal: true } } })
  }

  it('offers the cape just earned, 99 or 200M, only to someone who can wear it', async () => {
    const w = show([ninetyNine('Agility'), { type: 'skill_xp', skill: 'Magic', value: 200_000_000, title: '200M Magic XP', occurredAt: at, cheers: 0 }])
    const buttons = w.findAll('.congrats-theme')
    expect(buttons.map((b) => b.text())).toEqual(['Try the theme', 'Try the theme'])
    for (const b of buttons) await b.trigger('click')
    expect(w.emitted('theme')).toEqual([['skill99:Agility'], ['skill200:Magic']])
    expect(show([ninetyNine('Cooking')], false).find('.congrats-theme').exists()).toBe(false)
  })

  it('offers one cape from a run of 99s', async () => {
    const w = show([ninetyNine('Agility'), ninetyNine('Mining'), ninetyNine('Fishing')])
    await w.find('.congrats-theme').trigger('click')
    expect(w.find('.congrats-theme').text()).toBe('Try a cape')
    expect(w.emitted('theme')).toEqual([['skill99:Agility']])
  })
})
