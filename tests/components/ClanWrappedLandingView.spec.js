// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanWrappedLandingView from '@/views/ClanWrappedLandingView.vue'
import { clansApi } from '@/api/clans'
import { askSignIn } from '@/composables/useSignInPrompt'
import { ApiError } from '@/api/client'

const loggedIn = ref(false)
vi.mock('@/api/clans', () => ({ clansApi: { importPreview: vi.fn(), importStart: vi.fn(), mine: vi.fn() } }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn }), waitForAuth: () => Promise.resolve() }))
vi.mock('@/composables/useSignInPrompt', () => ({ askSignIn: vi.fn() }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

const preview = { groupId: 12, name: 'Gielinor Legends', memberCount: 48, moderators: 3, skipped: 1, foundedAt: '2024-02-11T00:00:00Z' }

async function open(path = '/clan-wrapped') {
  const stub = { template: '<i />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/clan-wrapped', name: 'clanWrappedLanding', component: ClanWrappedLandingView },
      { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: stub },
    ],
  })
  router.push(path)
  await router.isReady()
  const w = mount(ClanWrappedLandingView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  loggedIn.value = false
  clansApi.mine.mockResolvedValue({ clans: [] })
})

describe('the clan Wrapped front door', () => {
  it('has one h1, an example marked as one, the steps and the questions', async () => {
    const { w } = await open()
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.find('.cwl-tag').text()).toBe('Example')
    expect(w.findAll('.cwl-steps li')).toHaveLength(3)
    expect(w.findAll('.cwl-faq details').length).toBeGreaterThan(5)
  })

  it('shows a whole example clan year, with made-up names, built from the real Wrapped pieces', async () => {
    const { w } = await open()
    expect(w.find('.cwl-fan').exists()).toBe(true)
    expect(w.findAll('.cwx .cwy-podium li')).toHaveLength(3)
    expect(w.findAll('.cwx .cwy-award')).toHaveLength(6)
    expect(w.findAll('.cwx .cwy-ach-item')).toHaveLength(6)
    expect(w.find('.cwx .cwy-heat').exists()).toBe(true)
    expect(w.find('.cwx .cwx-tag').text()).toBe('Example')
  })

  it('asks a signed out visitor to log in first, and brings the group back with them', async () => {
    const { w } = await open()
    await w.find('input[name="wom-group"]').setValue('wiseoldman.net/groups/12')
    await w.find('form').trigger('submit')
    expect(askSignIn).toHaveBeenCalledTimes(1)
    const prompt = askSignIn.mock.calls[0][0]
    expect(prompt.title).toContain('Log in')
    expect(prompt.next).toBe('/clan-wrapped?group=wiseoldman.net%2Fgroups%2F12&go=1')
    expect(clansApi.importPreview).not.toHaveBeenCalled()
  })

  it('checks the group when signed in, shows what comes over, then imports and opens the clan\'s Wrapped', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockResolvedValue(preview)
    clansApi.importStart.mockResolvedValue({ slug: 'gielinor-legends', name: 'Gielinor Legends', memberCount: 48 })
    const { w, router } = await open()
    await w.find('input[name="wom-group"]').setValue('12')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.importPreview).toHaveBeenCalledWith('12')
    expect(clansApi.importStart).not.toHaveBeenCalled()
    expect(w.find('.cwl-preview').text()).toContain('Gielinor Legends')
    expect(w.find('.cwl-preview').text()).toContain('48 members')
    expect(w.find('.cwl-preview').text()).toContain('1 name cannot be used')
    await w.find('.cwl-preview-actions .btn-primary').trigger('click')
    await flushPromises()
    expect(clansApi.importStart).toHaveBeenCalledWith('12')
    expect(router.currentRoute.value.path).toBe('/clans/gielinor-legends/wrapped')
  })

  it('does not offer the import when the account is not a leader of the group, and says why', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockResolvedValue({ ...preview, canImport: false, blocked: { reason: 'claim', message: 'Only a leader or moderator of this group can import it.', leaders: ['Boss'], memberOf: [] } })
    const { w } = await open()
    await w.find('input[name="wom-group"]').setValue('12')
    await w.find('form').trigger('submit')
    await flushPromises()
    // The reason opens in a dialog over the page, so it cannot be missed.
    const dlg = document.body.querySelector('.cib[role="alertdialog"]')
    expect(dlg).toBeTruthy()
    expect(dlg.querySelector('.cib-title').textContent).toBe("Only this group's leaders can import it")
    expect(dlg.querySelector('.cib-why').textContent).toContain('Claim your RuneScape name')
    expect(dlg.querySelector('a').textContent).toBe('Claim your player')
    expect([...dlg.querySelectorAll('.cib-names li')].map((l) => l.textContent)).toEqual(['Boss'])
    expect(w.find('.cwl-preview-actions .btn-primary').exists()).toBe(false)
    expect(clansApi.importStart).not.toHaveBeenCalled()
    // Closing it takes you back to the group box, ready for another group.
    ;[...dlg.querySelectorAll('button')].find((b) => b.textContent === 'Use a different group').click()
    await flushPromises()
    expect(document.body.querySelector('.cib')).toBeNull()
    expect(w.find('.cwl-preview').exists()).toBe(false)
    w.unmount()
  })

  it('shows who they will import as when they are a leader', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockResolvedValue({ ...preview, canImport: true, importAs: 'Boss Man', blocked: null })
    const { w } = await open()
    await w.find('input[name="wom-group"]').setValue('12')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.cwl-ok').text()).toBe('You can import this as Boss Man.')
    expect(w.find('.cwl-preview-actions .btn-primary').exists()).toBe(true)
  })

  it('lets them pick a different group after the check', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockResolvedValue(preview)
    const { w } = await open()
    await w.find('input[name="wom-group"]').setValue('12')
    await w.find('form').trigger('submit')
    await flushPromises()
    await w.find('.cwl-preview-actions .btn-ghost').trigger('click')
    expect(w.find('.cwl-preview').exists()).toBe(false)
    expect(w.find('input[name="wom-group"]').element.value).toBe('12')
  })

  it('checks the group straight away on coming back from logging in, and clears the address', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockResolvedValue(preview)
    const { w, router } = await open('/clan-wrapped?group=12&go=1')
    expect(clansApi.importPreview).toHaveBeenCalledWith('12')
    expect(w.find('.cwl-preview').exists()).toBe(true)
    expect(clansApi.importStart).not.toHaveBeenCalled()
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('shows the reason when the group cannot be used or an import was just made', async () => {
    loggedIn.value = true
    clansApi.importPreview.mockRejectedValue(new ApiError('That group has no members to import.', 400))
    const { w } = await open()
    await w.find('input[name="wom-group"]').setValue('9')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toBe('That group has no members to import.')
    expect(w.find('.cwl-preview').exists()).toBe(false)

    clansApi.importPreview.mockResolvedValue(preview)
    clansApi.importStart.mockRejectedValue(new ApiError('You imported a group a moment ago. Try again in an hour.', 429))
    await w.find('form').trigger('submit')
    await flushPromises()
    await w.find('.cwl-preview-actions .btn-primary').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('Try again in an hour')
  })

  it('points a signed in visitor with clans to their clans\' Wrapped', async () => {
    loggedIn.value = true
    clansApi.mine.mockResolvedValue({ clans: [{ slug: 'tkc', name: 'The Killer Clan' }] })
    const { w } = await open()
    const link = w.find('.cwl-mine a')
    expect(link.text()).toBe("The Killer Clan's year")
    expect(link.attributes('href')).toBe('/clans/tkc/wrapped')
  })
})
