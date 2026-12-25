<template>
  <div ref="root" class="cbg-pop" :class="{ up }" :style="{ left: `${pos.left}px`, top: `${pos.top}px`, width: `${pos.width}px`, '--arrow': `${pos.arrow}px` }" role="dialog" :aria-label="title" aria-live="polite">
    <i class="cbg-pop-arrow" aria-hidden="true" />
    <header class="cbg-pop-head">
      <span class="cbg-pop-icon" :class="{ 'is-plain': !icon }">
        <img v-if="icon" :src="icon" alt="" width="34" height="34" />
        <b v-else aria-hidden="true">{{ tile.kind === 'free' ? '★' : '✋' }}</b>
      </span>
      <div class="cbg-pop-title">
        <span class="cbg-pop-kind" :class="`is-${tile.kind}`">{{ kindLabel }}</span>
        <h2>{{ title }}</h2>
      </div>
      <button class="cbg-pop-x" type="button" aria-label="Close" @click="$emit('close')">×</button>
    </header>

    <p class="cbg-pop-goal">{{ goal }}</p>

    <p v-if="teams.length > 1 && tile.kind !== 'free'" class="cbg-pop-count">
      <b>{{ doneCount }}</b> of {{ teams.length }} {{ teams.length === 1 ? 'team has' : 'teams have' }} this one
    </p>

    <ul v-if="tile.kind !== 'free'" class="cbg-pop-teams">
      <li v-for="row in rows" :key="row.team.id" :class="{ 'is-done': row.done }" :style="{ '--team': row.team.colour }">
        <div class="cbg-pop-row">
          <i class="cbg-dot" aria-hidden="true" />
          <span class="cbg-pop-name">{{ row.team.name }}</span>
          <span v-if="row.first" class="cbg-pop-first">First</span>
          <span class="cbg-pop-val">
            <template v-if="row.done">✓ Done</template>
            <template v-else-if="row.text">{{ row.text }}</template>
            <template v-else>Not yet</template>
          </span>
        </div>
        <div v-if="row.showBar" class="cbg-pop-bar" aria-hidden="true"><i :style="{ width: `${row.pct}%`, minWidth: row.pct ? '4px' : 0 }" /></div>
        <p v-if="row.done && row.when" class="cbg-pop-when">
          {{ row.when }}<a v-if="row.proof" class="cbg-pop-proof" :href="row.proof" target="_blank" rel="noopener noreferrer">See the proof</a>
        </p>
        <div v-if="canTick && tile.kind === 'manual'" class="cbg-pop-act">
          <button v-if="row.done" class="btn btn-ghost" type="button" :disabled="busy" @click="$emit('untick', row.team)">Undo</button>
          <button v-else class="btn btn-primary" type="button" :disabled="busy" @click="$emit('tick', row.team)">Tick it off</button>
        </div>
      </li>
    </ul>

    <label v-if="canTick && tile.kind === 'manual'" class="cmt-field cbg-pop-proof-field">
      <span>Proof link <small>optional, a screenshot address</small></span>
      <input :value="proof" type="url" placeholder="https://" autocomplete="off" data-1p-ignore @input="$emit('update:proof', $event.target.value)" />
    </label>
    <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { formatXp } from '@/utils/osrsSkills'
import { tileIcon, tileTitle } from '@/utils/bingoBoard'

// What one tile is, in plain words, and how every team is getting on with it: a bar per team, who was first, and a leader's tick for a hand-ticked tile.
// It opens beside the tile that was clicked (above it near the bottom of the screen) and closes on Escape or a click anywhere else.
const props = defineProps({
  tile: { type: Object, required: true },
  teams: { type: Array, default: () => [] },
  anchor: { type: Object, default: null },
  canTick: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
  proof: { type: String, default: '' },
})
const emit = defineEmits(['close', 'tick', 'untick', 'update:proof'])

const root = ref(null)
const up = ref(false)
const pos = reactive({ left: 0, top: 0, width: 340, arrow: 40 })

const icon = computed(() => tileIcon(props.tile))
const title = computed(() => tileTitle(props.tile) || 'Tile')
const kindLabel = computed(() => ({ activity: 'Kills', skill_xp: 'Skill XP', skill_level: 'Reach a level', manual: 'Ticked by a leader', free: 'Free square' })[props.tile.kind] || 'Tile')
const goal = computed(() => {
  const t = props.tile
  if (t.kind === 'free') return 'A free square. It is done for everyone from the start.'
  if (t.kind === 'manual') return 'Drops, pets and quests are not on the hiscores, so a leader ticks this one when it happens.'
  if (t.kind === 'skill_level') return `Get ${t.name} to level ${t.target} during the bingo. A teammate who was already there at the start does not count.`
  if (t.kind === 'skill_xp') return `Gain ${Number(t.target).toLocaleString('en-US')} ${t.name} XP between you. Teammates add up.`
  return `${tileTitle(t)} between you, counted from the hiscores. Teammates add up.`
})

const num = (v) => (v >= 10_000 ? formatXp(v) : Number(v).toLocaleString('en-US'))
const dayTime = (d) => new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// One row per team: those who finished first (earliest on top), then the closest behind.
const rows = computed(() => {
  const t = props.tile
  const list = props.teams.map((team) => {
    const p = team.progress[t.id]
    const done = Boolean(p?.done)
    const goalN = p?.goal || 1
    const numeric = t.kind === 'activity' || t.kind === 'skill_xp'
    const pct = done ? 100 : Math.min(100, Math.round(((p?.progress || 0) / goalN) * 100))
    return {
      team,
      done,
      doneAt: p?.doneAt || null,
      proof: p?.proof || '',
      pct,
      showBar: numeric,
      text: numeric && p ? `${num(Math.min(p.progress, goalN))} / ${num(goalN)}` : '',
      when: p?.doneAt ? dayTime(p.doneAt) : '',
      first: false,
    }
  })
  list.sort((a, b) => (a.done !== b.done ? (a.done ? -1 : 1) : a.done ? String(a.doneAt).localeCompare(String(b.doneAt)) : b.pct - a.pct))
  if (list.length > 1 && list[0]?.done && list[0].doneAt) list[0].first = true
  return list
})
const doneCount = computed(() => rows.value.filter((r) => r.done).length)

function place() {
  const el = root.value
  const a = props.anchor
  const host = el?.offsetParent
  if (!el || !a || !host) return
  const h = host.getBoundingClientRect()
  const r = a.getBoundingClientRect()
  const width = Math.min(340, h.width)
  const height = el.offsetHeight
  const center = r.left - h.left + r.width / 2
  const left = Math.max(0, Math.min(center - width / 2, h.width - width))
  // Below the tile unless the screen runs out there and there is room above.
  up.value = window.innerHeight - r.bottom < height + 20 && r.top > height + 90
  pos.width = width
  pos.left = left
  pos.top = up.value ? r.top - h.top - height - 12 : r.bottom - h.top + 12
  pos.arrow = Math.max(22, Math.min(center - left, width - 22))
}
async function settle() {
  await nextTick()
  place()
}
const onOutside = (e) => {
  if (root.value?.contains(e.target) || e.target.closest?.('.cbg-tile')) return
  emit('close')
}
const onKey = (e) => e.key === 'Escape' && emit('close')

onMounted(async () => {
  await settle()
  root.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  document.addEventListener('pointerdown', onOutside)
  document.addEventListener('keydown', onKey)
  window.addEventListener('resize', place)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', place)
})
watch(() => [props.tile, props.anchor, props.teams, props.canTick, props.error], settle, { deep: false })
</script>
