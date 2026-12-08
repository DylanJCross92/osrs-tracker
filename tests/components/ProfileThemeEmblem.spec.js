// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ProfileThemeEmblem from '@/components/profile/ProfileThemeEmblem.vue'
import { dressTheme, themeByKey } from '@/data/profileThemes'

const skills = { Smithing: { level: 99, xp: 200_000_000 }, Herblore: { level: 99, xp: 1 } }

describe('the emblem held up in the profile header', () => {
  it('is just the cape for a 99 theme, so it sits where the cape always sits', () => {
    const w = mount(ProfileThemeEmblem, { props: { theme: dressTheme(themeByKey('skill99:Smithing'), skills) } })
    expect(w.element.children).toHaveLength(1)
    expect(w.find('img').exists()).toBe(true)
    expect(w.classes()).not.toContain('is-mastery')
  })

  it('adds the 200M treatment around the same cape for a 200M theme', () => {
    const w = mount(ProfileThemeEmblem, { props: { theme: dressTheme(themeByKey('skill200:Smithing'), skills) } })
    expect(w.classes()).toContain('is-mastery')
    expect(w.find('.ph-mastery-tag').text()).toBe('200M')
    expect(w.findAll('img')).toHaveLength(1)
    // Nothing but the cape takes up room: the rest is positioned over it.
    expect([...w.element.children].filter((c) => c.tagName === 'svg' && !c.classList.contains('ph-wreath'))).toHaveLength(0)
  })
})
