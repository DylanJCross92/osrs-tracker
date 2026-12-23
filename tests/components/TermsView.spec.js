// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import TermsView from '@/views/TermsView.vue'
import router from '@/router'

describe('the terms of service page', () => {
  it('is at /terms and covers the things people agree to', () => {
    expect(router.getRoutes().some((r) => r.path === '/terms' && r.name === 'terms')).toBe(true)
    const w = mount(TermsView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(w.find('h1').text()).toBe('Terms of Service')
    for (const h of ['Not affiliated with Jagex', 'Accounts', 'Fair use', 'The Discord bot', 'No guarantees']) expect(w.text()).toContain(h)
  })

  it('links to the privacy policy and the contact page', () => {
    const w = mount(TermsView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    const to = w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
    expect(to).toContain('/privacy')
    expect(to).toContain('/contact')
  })
})
