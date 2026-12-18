import { describe, expect, it } from 'vitest'
import { RELEASE_NOTES } from '@/data/releaseNotes'
import { itemGoalById } from '@/data/itemGoals'
import router from '@/router'

// Each link in the release notes is checked against the site's own routes, so a renamed or removed page is caught here.
describe('release note links', () => {
  const links = RELEASE_NOTES.flatMap((d) => d.items).filter((i) => i.link).map((i) => i.link)
  const tabs = ['', 'goals', 'history']

  it('has links, each with a short label', () => {
    expect(links.length).toBeGreaterThan(50)
    for (const link of links) expect(link.label.length, link.label).toBeLessThanOrEqual(24)
  })

  it('points every link at a page that exists', () => {
    for (const link of links) {
      if (link.to === undefined) {
        expect(tabs, link.label).toContain(link.profile)
        continue
      }
      const route = router.resolve(link.to)
      expect(route.name, link.to).not.toBe('notFound')
      if (route.name === 'plannerItem') expect(itemGoalById(route.params.item), link.to).toBeTruthy()
    }
  })
})
