// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

import PageScene from '@/components/profile/PageScene.vue'
import { themeByKey } from '@/data/profileThemes'

const set = (target, key, value) => Object.defineProperty(target, key, { configurable: true, value })
const scene = () => document.body.querySelector('.pp-scene')
async function scrollTo(y) {
  set(window, 'scrollY', y)
  window.dispatchEvent(new Event('scroll'))
  await nextTick()
}

describe('the scene along the bottom of a themed profile', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (run) => (run(), 0))
    set(window, 'innerHeight', 800)
    set(window, 'scrollY', 0)
    set(document.documentElement, 'scrollHeight', 3000)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete document.documentElement.scrollHeight
    document.body.innerHTML = ''
  })

  it('stays faint while the page is over it, and comes fully into view at the bottom', async () => {
    const w = mount(PageScene, { props: { theme: themeByKey('skill99:Agility') }, attachTo: document.body })
    set(document.body.querySelector('.pp-room'), 'offsetHeight', 200)
    await scrollTo(0)
    expect(scene().style.getPropertyValue('--reveal')).toBe('0')
    await scrollTo(2000)
    expect(scene().style.getPropertyValue('--reveal')).toBe('0')
    await scrollTo(2100)
    expect(scene().style.getPropertyValue('--reveal')).toBe('0.25')
    await scrollTo(2200)
    expect(scene().style.getPropertyValue('--reveal')).toBe('1')
    // A bounce past the end changes nothing.
    await scrollTo(2260)
    expect(scene().style.getPropertyValue('--reveal')).toBe('1')
    w.unmount()
    expect(document.body.querySelector('.pp-room')).toBeNull()
    expect(scene()).toBeNull()
  })
})
