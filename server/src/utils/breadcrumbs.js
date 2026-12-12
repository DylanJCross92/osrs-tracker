// Breadcrumb structured data for search engines. Google reads every crumb but the last as a link, so a crumb with no page of its own
// ("Missing field item") is left out rather than sent without an address.
export function breadcrumbList(crumbs) {
  const kept = crumbs.filter((c, i) => c.name && (c.url || i === crumbs.length - 1))
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: kept.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, ...(c.url ? { item: c.url } : {}) })),
  }
}
