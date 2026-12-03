// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CampFire from '@/components/campfires/CampFire.vue'
import { COLD_LOGS, FIRE_ART } from '@/data/campfireArt'

const drawn = (props) => mount(CampFire, { props }).findAll('path').map((p) => p.attributes('d'))

describe('the three fires', () => {
  it('draws each size differently, and only the logs when unlit', () => {
    for (const stage of ['ember', 'campfire', 'bonfire']) expect(drawn({ stage })).toEqual(FIRE_ART[stage].map((p) => p.d))
    expect(new Set(['ember', 'campfire', 'bonfire'].map((stage) => drawn({ stage }).join())).size).toBe(3)
    expect(drawn({})).toEqual(drawn({ stage: 'campfire' }))
    expect(drawn({ stage: 'bonfire', lit: false })).toEqual(COLD_LOGS.map((p) => p.d))
  })

  it('is the same drawing on the share picture', () => {
    expect(readFileSync('server/src/utils/campfireArt.js', 'utf8')).toBe(readFileSync('src/data/campfireArt.js', 'utf8'))
  })
})
