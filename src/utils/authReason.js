// What the log-in and sign-up pages say about why an account is needed, from the page the visitor was headed to (`next`).
// A visitor sent from the RuneLite plugin's setup steps should read what to do, not a general line.
export function reasonForNext(next) {
  const to = String(next || '')
  if (!to.startsWith('/') || to.startsWith('//')) return ''
  const [pathname, query = ''] = to.split('?')
  if (pathname === '/account' && new URLSearchParams(query).get('tab') === 'runelite') return 'Log in, or sign up if you are new, to get the sync key for the TickGains RuneLite plugin. It is free.'
  if (pathname === '/account' || pathname.startsWith('/account/')) return 'Log in to open your account.'
  return 'You need to be logged in to open that page.'
}
