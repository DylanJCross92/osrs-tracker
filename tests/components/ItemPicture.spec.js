import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ItemPicture from '@/components/ItemPicture.vue'

describe('ItemPicture', () => {
  it('shows the large drawing at the width needed', () => {
    const w = mount(ItemPicture, { props: { icon: 'Abyssal whip.png', name: 'Abyssal whip', size: 56 }, attrs: { width: 56, height: 56 } })
    expect(decodeURIComponent(w.attributes('src'))).toMatch(/\/images\/w128\/Abyssal_whip_detail\.png$/)
    expect(w.attributes('width')).toBe('56')
    expect(w.attributes('data-icon')).toBeUndefined()
  })

  it('falls back to the small icon, marked so it stays crisp, when there is no drawing; hides if that is missing too', async () => {
    const w = mount(ItemPicture, { props: { icon: 'Guam seed.png', name: 'Guam seed', size: 28 } })
    await w.trigger('error')
    expect(decodeURIComponent(w.attributes('src'))).toMatch(/\/images\/wiki\/Guam_seed\.png$/)
    expect(w.attributes('data-icon')).toBe('1')
    await w.trigger('error')
    expect(w.element.style.visibility).toBe('hidden')
  })

  it('starts again with a drawing when it is given another item', async () => {
    const w = mount(ItemPicture, { props: { icon: 'Guam seed.png', name: 'Guam seed' } })
    await w.trigger('error')
    await w.setProps({ icon: 'Abyssal whip.png', name: 'Abyssal whip' })
    expect(decodeURIComponent(w.attributes('src'))).toMatch(/Abyssal_whip_detail\.png$/)
  })
})
