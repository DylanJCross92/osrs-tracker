<template>
  <div v-if="shown" ref="el" class="phc" :class="{ 'is-below': below }" :style="{ left: `${pos.left}px`, top: `${pos.top}px` }" role="tooltip" aria-hidden="true">
    <template v-if="row">
      <header class="phc-head">
        <ThemedAvatar :name="row.username" frame="phc-avatar" />
        <span class="phc-who">
          <b class="phc-name">{{ row.displayName }}<RelationMark :name="row.username" /></b>
          <small>{{ row.offHiscores ? `Not on the hiscores for ${row.offHiscores.days} days` : kind }}</small>
        </span>
        <small v-if="updated" class="phc-foot">{{ updated }}</small>
      </header>
      <dl v-if="row.latest" class="phc-stats">
        <div class="is-wide"><dt>Overall XP</dt><dd>{{ row.latest.overallXp.toLocaleString() }}</dd></div>
        <div><dt>Rank</dt><dd>{{ row.latest.overallRank > 0 ? `#${row.latest.overallRank.toLocaleString()}` : '–' }}</dd></div>
        <div><dt>Total level</dt><dd>{{ row.latest.overallLevel.toLocaleString() }}</dd></div>
        <div><dt>Combat</dt><dd>{{ combat || '–' }}</dd></div>
        <div class="is-wide"><dt>Today</dt><dd :class="{ 'is-gain': gain('day') }">{{ gain('day') || '–' }}</dd></div>
        <div><dt>7 days</dt><dd :class="{ 'is-gain': gain('week') }">{{ gain('week') || '–' }}</dd></div>
        <div><dt>30 days</dt><dd :class="{ 'is-gain': gain('month') }">{{ gain('month') || '–' }}</dd></div>
        <div><dt>Top skill</dt><dd class="phc-skill"><img v-if="topSkill && SKILL_ICON_FILES[topSkill]" class="phc-skill-ic" :src="skillIconSrc(topSkill)" alt="" width="18" height="18" /><span>{{ topSkill || '–' }}</span></dd></div>
      </dl>
      <p v-else class="phc-none">No stats yet</p>
    </template>
    <div v-else class="phc-load dash-sk" aria-hidden="true">
      <header class="phc-head"><span class="phc-avatar sk" /><span class="phc-who"><b class="sk sk-w100">Player name</b></span></header>
      <dl class="phc-stats"><div v-for="n in 8" :key="n" :class="{ 'is-wide': n % 4 === 1 }"><dt class="sk sk-w60">Label</dt><dd class="sk sk-w80">0,000,000</dd></div></dl>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import RelationMark from '@/components/RelationMark.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import { combatLevel } from '@/utils/combat'
import { formatRelative } from '@/utils/time'
import { formatXp, SKILL_ICON_FILES, skillIconSrc } from '@/utils/osrsSkills'
import { loadQuick, peekQuick } from '@/utils/playerQuick'
import { tooltipPosition } from '@/utils/tooltipPosition'

// The site's one player card: rest the mouse on any player's picture or name (anything linking to their profile, or marked data-player) and a
// small card shows their numbers. Nothing on a phone, which has no hover. Pictures and names do not need to know about it.
const SHOW_AFTER_MS = 380
const shown = ref(false)
const row = ref(null)
const below = ref(false)
const pos = ref({ left: 0, top: 0 })
const el = ref(null)
let target = null
let name = ''
let timer = 0
let seq = 0

const TYPE = { iron: 'Ironman', ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' }
const BUILD = { skiller: 'Level 3 skiller', pure: '1 Defence pure', zerker: 'Zerker' }
const kind = computed(() => {
  const r = row.value
  if (!r) return ''
  const parts = [TYPE[r.accountType], BUILD[r.build] || (r.freeToPlay ? 'Free-to-play' : '')].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'Regular account'
})
const combat = computed(() => {
  const skills = row.value?.latest?.skills
  return skills && Object.keys(skills).length ? combatLevel(Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, Number(v.level) || 1]))) : 0
})
const gain = (period) => {
  const xp = row.value?.gains?.[period]?.xp
  return xp > 0 ? `+${formatXp(xp)} XP` : ''
}
const topSkill = computed(() => (row.value?.gains?.week?.xp > 0 ? row.value.gains.week.topSkill : null))
const updated = computed(() => {
  const at = row.value?.lastCheckedAt || row.value?.latest?.capturedAt
  if (!at) return ''
  const t = formatRelative(at)
  return t === 'Just now' ? 'Updated just now' : /^\d+[mhd]$/.test(t) ? `Updated ${t} ago` : `Updated ${t}`
})

// A player's name from what the mouse is over: a link to a profile, or anything marked with the name.
const PROFILE = /^\/player\/([^/?#]+)\/?$/
const nameOf = (node) => {
  const t = node instanceof Element ? node.closest('[data-player], a[href^="/player/"]') : null
  // Not on a control that opens something (a player picker, a menu of profiles): clicking it is the point, and the card would sit over what opens.
  if (!t || t.closest('button, [role="menu"], [role="listbox"], [data-no-player-card]')) return null
  // Only on the picture or the name itself: a badge, button or anything else inside the row that says something of its own gets its own tooltip.
  const own = node.closest('[title], [data-own-tip], button')
  if (own && own !== t && t.contains(own)) return null
  const direct = t.getAttribute('data-player')
  if (direct) return { t, name: direct }
  const m = PROFILE.exec(t.getAttribute('href') || '')
  if (!m) return null
  try {
    return { t, name: decodeURIComponent(m[1]) }
  } catch {
    return null
  }
}

function hide() {
  clearTimeout(timer)
  seq++
  shown.value = false
  row.value = null
  target = null
  name = ''
}

async function place() {
  await nextTick()
  if (!el.value || !target) return
  const r = target.getBoundingClientRect()
  const p = tooltipPosition(r, { width: el.value.offsetWidth, height: el.value.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
  pos.value = { left: p.left, top: p.top }
  below.value = p.below
}

function start(found) {
  if (found.t === target) return
  hide()
  target = found.t
  name = found.name
  const mine = seq
  const known = peekQuick(name)
  // The numbers are asked for straight away, so they are usually there by the time the pause is over.
  const asked = loadQuick(name)
  timer = window.setTimeout(async () => {
    if (mine !== seq) return
    shown.value = true
    row.value = known ? known.row : null
    place()
    const r = await asked
    if (mine !== seq) return
    // A name the site does not track has nothing to show.
    if (!r) return hide()
    row.value = r
    place()
  }, SHOW_AFTER_MS)
}

const canHover = () => window.matchMedia?.('(hover: hover)').matches !== false
const onOver = (e) => {
  if (!canHover()) return
  const found = nameOf(e.target)
  if (found) start(found)
  else if (target) hide()
}
const onOut = (e) => {
  if (target && !target.contains(e.relatedTarget)) hide()
}
const onKey = (e) => {
  if (e.key === 'Escape') hide()
}

onMounted(() => {
  // Before the title tooltip's own listener, which lifts titles off what it shows for, so a title is still there to be seen here.
  document.addEventListener('mouseover', onOver, true)
  document.addEventListener('mouseout', onOut)
  document.addEventListener('mousedown', hide)
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', hide, true)
})
onBeforeUnmount(() => {
  hide()
  document.removeEventListener('mouseover', onOver, true)
  document.removeEventListener('mouseout', onOut)
  document.removeEventListener('mousedown', hide)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', hide, true)
})
</script>
