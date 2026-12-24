import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import CustomMethodFields from '@/components/planner/CustomMethodFields.vue'
import { useCustomMethods } from '@/composables/useCustomMethods'

// The form for a method of the player's own, with the list of the ones they saved before.
const blank = () => ({ name: '', xpPerHour: null, gpPerHour: null })
function open(skill = 'Mining', start = blank()) {
  const model = ref(start)
  const w = mount({ components: { CustomMethodFields }, setup: () => ({ model, skill }), template: '<CustomMethodFields v-model="model" :skill="skill" />' })
  return { w, model }
}
const saveBtn = (w) => w.find('.cmf-save-btn')

beforeEach(() => {
  const { list, remove } = useCustomMethods()
  for (const m of [...list.value]) remove(m.id)
})

describe('CustomMethodFields with a skill', () => {
  it('cannot save without a name or xp an hour, and says why', async () => {
    const { w } = open('Mining', { name: '', xpPerHour: 45_000, gpPerHour: null })
    expect(saveBtn(w).attributes('disabled')).toBeDefined()
    expect(w.find('.cmf-foot small').text()).toContain('name')
    const empty = open('Mining', { name: 'Spot', xpPerHour: null, gpPerHour: null })
    expect(saveBtn(empty.w).attributes('disabled')).toBeDefined()
  })

  it('saves a method, lists it, and shows it as saved', async () => {
    const { w } = open('Mining', { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000 })
    expect(w.find('.cmf-saved').exists()).toBe(false)
    await saveBtn(w).trigger('click')
    await nextTick()
    expect(w.find('.cmf-saved').text()).toContain('My iron spot')
    expect(w.find('.cmf-saved').text()).toContain('45,000')
    expect(saveBtn(w).text()).toContain('Saved to my list')
    expect(saveBtn(w).attributes('disabled')).toBeDefined()
    // it is kept in the browser, where the account sync picks it up
    expect(JSON.parse(localStorage.getItem('tickgains-custom-methods-v1'))[0]).toMatchObject({ skill: 'Mining', name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000 })
  })

  it('lists only the methods of its own skill', async () => {
    useCustomMethods().save('Smithing', { name: 'Cannonballs', xpPerHour: 30_000 })
    const { w } = open('Mining')
    await nextTick()
    expect(w.find('.cmf-saved').exists()).toBe(false)
    expect(open('Smithing').w.find('.cmf-saved').text()).toContain('Cannonballs')
  })

  it('fills the form from a saved method, and can remove it', async () => {
    useCustomMethods().save('Mining', { name: 'Blast mining', xpPerHour: 52_000, gpPerHour: null })
    const { w, model } = open('Mining')
    await nextTick()
    await w.find('.cmf-saved .mpick-row').trigger('click')
    expect(model.value).toEqual({ name: 'Blast mining', xpPerHour: 52_000, gpPerHour: null, intensity: '', minLevel: null, note: '' })
    await nextTick()
    expect(w.find('.cmf-saved .mpick-row').classes()).toContain('active')
    await w.find('.cmf-saved .mpick-del').trigger('click')
    await nextTick()
    expect(w.find('.cmf-saved').exists()).toBe(false)
    expect(useCustomMethods().list.value).toHaveLength(0)
  })
})

describe('CustomMethodFields without a skill', () => {
  it('has no list and no save button', () => {
    const w = mount(CustomMethodFields, { props: { modelValue: { name: 'a', xpPerHour: 5, gpPerHour: null } } })
    expect(w.find('.cmf-saved').exists()).toBe(false)
    expect(w.find('.cmf-foot').exists()).toBe(false)
  })
})

describe('CustomMethodFields extras', () => {
  it('keeps effort, level needed and a note with the method, and shows them in the list', async () => {
    const { w, model } = open('Mining')
    await w.find('input[placeholder="What you call it"]').setValue('Dense runestone')
    await w.findAll('input').find((i) => i.attributes('placeholder') === 'Where it is, or what it needs (optional)').setValue('Needs Prifddinas')
    expect(model.value).toMatchObject({ name: 'Dense runestone', note: 'Needs Prifddinas' })
    useCustomMethods().save('Mining', { name: 'Dense runestone', xpPerHour: 60_000, gpPerHour: null, intensity: 'High', minLevel: 38, note: 'Needs Prifddinas' })
    await nextTick()
    const row = w.find('.cmf-saved .mpick-row')
    expect(row.text()).toContain('High')
    expect(row.text()).toContain('38')
  })
})
