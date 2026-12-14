// Where a visit came from, in words, for the owner's visitor log. The first page of a visit records `source` (the kind of place), `referrer`
// (the name of the site that sent them, when the browser gave one) and `utm_source` (the tag on the link, when it had one).

// The same names as SOURCE_LABELS on the server (a test keeps them alike).
export const SOURCE_NAMES = {
  discord: 'Discord',
  x: 'X / Twitter',
  reddit: 'Reddit',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  twitch: 'Twitch',
  google: 'Google',
  bing: 'Bing',
  duckduckgo: 'DuckDuckGo',
  wiki: 'OSRS Wiki',
  chatgpt: 'ChatGPT',
  perplexity: 'Perplexity',
  claude: 'Claude',
  gemini: 'Gemini',
  copilot: 'Copilot',
  other: 'Other sites',
  direct: 'Direct or app',
}

/**
 * The place a visit came from, from its source's name ('Reddit', 'Other sites'), the site and the link's tag: 'reddit.com',
 * 'X / Twitter (t.co)', 'a link tagged newsletter'. '' when they came directly or nothing was kept.
 */
export function originPlace(label, referrer = '', tag = '') {
  if (!label || label === SOURCE_NAMES.direct) return ''
  if (label === SOURCE_NAMES.other) return referrer || (tag ? `a link tagged ${tag}` : 'another site')
  if (!referrer) return label
  // The site's own name says it already (reddit.com), unless it is an address like t.co.
  return referrer.includes(label.split(' ')[0].toLowerCase()) ? referrer : `${label} (${referrer})`
}

/** 'Came from reddit.com' or 'Came directly' for the details of a visit's first page; '' for any other page. */
export function landingOrigin(props = {}) {
  if (!props.landing || !props.source) return ''
  const place = originPlace(SOURCE_NAMES[props.source] || props.source, props.referrer, props.utm_source)
  return place ? `Came from ${place}` : 'Came directly'
}
