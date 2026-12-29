// The sections of the statistics page, in the order they appear in its side list.
export const SECTIONS = [
  { label: '', items: [{ key: 'overview', icon: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z', label: 'Overview' }] },
  {
    label: 'Audience',
    items: [
      { key: 'live', icon: 'M3 12h4l3-8 4 16 3-8h4', label: 'Live activity' },
      { key: 'visitors', icon: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 4.2a3.5 3.5 0 0 1 0 6.6', label: 'Visitors' },
      { key: 'traffic', icon: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6', label: 'Traffic and pages' },
      { key: 'funnels', icon: 'M4 5h16l-6 7v6l-4-2v-4z', label: 'Funnels' },
    ],
  },
  {
    label: 'Product',
    items: [
      { key: 'usage', icon: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4', label: 'Parts of the site' },
      { key: 'actions', icon: 'M13 3L5 14h6l-1 7 8-11h-6z', label: 'Actions' },
      { key: 'themes', icon: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-.5-.3-1-.3-1.5 0-.8.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z', label: 'Themes' },
      { key: 'sharing', icon: 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', label: 'Sharing' },
    ],
  },
  {
    label: 'Community',
    items: [
      { key: 'growth', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6', label: 'Site growth' },
      { key: 'followers', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', label: 'Most followed' },
      { key: 'discord', icon: 'M20 12a8 8 0 0 1-11.7 7.1L4 20l1-3.7A8 8 0 1 1 20 12z', label: 'Discord bot' },
    ],
  },
  { label: 'System', items: [{ key: 'imports', icon: 'M12 4v11M7 11l5 5 5-5M5 20h14', label: 'Imports' }] },
]

export const RANGES = [1, 7, 30, 90]
export const RANGE_SHORT = { 1: '24h', 7: '7 days', 30: '30 days', 90: '90 days' }

/** The address of a section on this page: the same range, the section named in `s` (the overview has none). */
export const sectionLink = (item, query = {}) => ({ query: { ...query, s: item.key === 'overview' ? undefined : item.key } })
