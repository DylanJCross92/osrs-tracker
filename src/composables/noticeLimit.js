// The announcement banners across the top of the site (components/*Notice.vue) are shown one at a time, and a new visitor used to be walked through every
// one ever put up. Only the newest few are worth showing, so this is the one place that says which. To add an announcement: put its id first in the list.
// The oldest then stops showing by itself.
export const MAX_NOTICES = 2

// Newest first. Each id is the one its own composable uses (the test checks they match and are in order).
export const NOTICE_IDS = ['resolutions-2026-12', 'discord-bot-2026-12', 'twins-2026-12', 'themes-2026-12']

/** Whether this announcement is one of the newest few, and so still allowed to show. */
export const isRecent = (id) => NOTICE_IDS.slice(0, MAX_NOTICES).includes(id)
