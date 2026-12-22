// Injects per-share-card meta tags into the built index.html template, so a
// plain HTTP GET (which is all link-unfurling bots like Discord/Twitter/
// iMessage ever do, they never run the SPA's JS) sees the right title,
// description, and og:image for that specific card. The Vue app still calls
// setPageMeta() client-side too, for in-app navigation and a consistent tab
// title once it hydrates, this is only about what a bot sees on first byte.

import { fitDescription, fitTitle } from './seoText.js'

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

// Replaces the content="..." value of the first <meta> tag matching
// (name|property)="attrValue", regardless of attribute order in the source.
function setMetaContent(html, attrValue, newContent) {
  const tagRe = new RegExp(`<meta[^>]*\\b(?:name|property)=["']${attrValue}["'][^>]*>`, 'i')
  return html.replace(tagRe, (tag) => tag.replace(/content=(["'])[^"']*\1/i, `content="${escapeHtml(newContent)}"`))
}

function setLinkHref(html, rel, newHref) {
  const tagRe = new RegExp(`<link[^>]*\\brel=["']${rel}["'][^>]*>`, 'i')
  return html.replace(tagRe, (tag) => tag.replace(/href=(["'])[^"']*\1/i, `href="${escapeHtml(newHref)}"`))
}

/**
 * template: the raw index.html string. { title, description, imageUrl,
 * pageUrl }: all plain text/URLs, escaped here, callers don't need to.
 */
export function injectCardMeta(template, { title, description, imageUrl, pageUrl, jsonLd, bodyHtml, noindex, preloadData }) {
  // Titles and descriptions are kept inside what a search result shows (see seoText.js).
  title = fitTitle(title)
  description = fitDescription(description)
  let html = template
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`)
  html = setMetaContent(html, 'description', description)
  html = setMetaContent(html, 'og:title', title)
  html = setMetaContent(html, 'og:description', description)
  html = setMetaContent(html, 'og:url', pageUrl)
  html = setMetaContent(html, 'og:image', imageUrl)
  html = setMetaContent(html, 'twitter:card', 'summary_large_image')
  html = setMetaContent(html, 'twitter:title', title)
  html = setMetaContent(html, 'twitter:description', description)
  html = setMetaContent(html, 'twitter:image', imageUrl)
  html = setLinkHref(html, 'canonical', pageUrl)
  if (noindex) html = html.replace('</head>', '<meta name="robots" content="noindex, follow"></head>')
  if (preloadData) {
    // The page's first data request starts with the HTML instead of after the scripts have run. The page's fetch sends cookies, so this does too.
    const links = [].concat(preloadData).map((href) => `<link rel="preload" as="fetch" href="${escapeHtml(href)}" crossorigin="use-credentials">`)
    html = html.replace('</head>', `${links.join('')}</head>`)
  }
  if (jsonLd) {
    // "<" is escaped so user-controlled text can never close the script tag.
    const json = JSON.stringify(jsonLd).replace(/</g, '\\u003c')
    html = html.replace('</head>', `<script type="application/ld+json">${json}</script></head>`)
  }
  if (bodyHtml) {
    // Crawler-visible content: the app replaces the contents of #app when it mounts. Callers escape their text. It is for search engines and
    // link previews, not people, so the page's own style (in index.html) keeps it out of sight until then instead of flashing as bare text.
    html = html.replace('<div id="app"></div>', `<div id="app"><div class="seo-prerender">${bodyHtml}</div></div>`)
  }
  return html
}

export { escapeHtml }
