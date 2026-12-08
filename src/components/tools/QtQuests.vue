<template>
  <div class="qtq">
    <!-- The matches float under the field, like the item and player searches -->
    <div class="qt-dd">
      <QtSearchInput ref="box" v-model="query" placeholder="Search a quest" @enter="matches[0] && pick(matches[0])" />
      <ul v-if="query && matches.length" class="qt-pick" role="listbox" aria-label="Matching quests">
        <li v-for="q in matches" :key="q.id"><button type="button" role="option" @click="pick(q)">{{ q.name }}<small v-if="q.difficulty"> · {{ q.difficulty }}</small></button></li>
      </ul>
    </div>
    <p v-if="query && !matches.length" class="qt-hint">No quest matches that.</p>

    <template v-if="quest && !query">
      <section class="qt-sec">
        <header class="qt-sec-head"><h3>Quest</h3></header>
        <div class="qt-item" role="status">
          <b>{{ quest.name }}</b>
          <p class="qt-sub">{{ facts }}</p>
        </div>
      </section>

      <section class="qt-sec">
        <header class="qt-sec-head"><h3>Needs</h3></header>
        <ul v-if="needs.length" class="qt-needs">
          <li v-for="n in needs" :key="n.key" :class="{ done: n.done }">
            <img v-if="n.skill" :src="skillIconSrc(n.skill)" alt="" width="16" height="16" />
            <span>{{ n.text }}</span>
            <small v-if="n.done">done</small>
          </li>
        </ul>
        <p v-else class="qt-sub">Nothing: it can be started right away.</p>
        <a v-if="quest.url" class="qt-more" :href="quest.url" target="_blank" rel="noopener">Quest guide on the Wiki &rarr;</a>
      </section>
    </template>
    <p v-else-if="!query" class="qt-hint">Search a quest to see the levels, quest points and quests it needs. Quests you have ticked in the tracker show as done.</p>
  </div>
</template>

<script setup>
import '@/assets/css/tools-qt-quests.css'
import { computed, onMounted, ref } from 'vue'
import QtSearchInput from './QtSearchInput.vue'
import { ALL_QUESTS, getQuest } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

// What a quest asks for, at a glance. Reads the same quest data as the planner and the tracker, so it always agrees with them.
const box = ref(null)
const query = ref('')
const picked = ref(QT_QUESTS.id)
const { questState } = useRequirements()
onMounted(() => {
  if (window.matchMedia?.('(hover: hover)')?.matches && !picked.value) box.value?.focus()
})

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const matches = computed(() => {
  const words = norm(query.value).split(' ').filter(Boolean)
  if (!words.length) return []
  return ALL_QUESTS.filter((q) => {
    const name = norm(q.name)
    return words.every((w) => name.includes(w))
  })
    .sort((a, b) => Number(norm(b.name).startsWith(norm(query.value))) - Number(norm(a.name).startsWith(norm(query.value))) || a.name.localeCompare(b.name))
    .slice(0, 6)
})
const quest = computed(() => (picked.value ? getQuest(picked.value) : null))

function pick(q) {
  picked.value = q.id
  QT_QUESTS.id = q.id
  query.value = ''
  track('quick_tool_quest', { source: 'pick' })
}

const facts = computed(() => {
  const q = quest.value
  if (!q) return ''
  const parts = [q.difficulty, q.length, q.members ? 'Members' : 'Free to play']
  if (q.qp) parts.push(`${q.qp} quest ${q.qp === 1 ? 'point' : 'points'}`)
  return parts.filter(Boolean).join(' · ')
})
const needs = computed(() => {
  const q = quest.value
  if (!q) return []
  const out = []
  for (const [skill, level] of Object.entries(q.reqs || {})) out.push({ key: `s:${skill}`, skill, text: `${level} ${skill}`, done: false })
  if (q.qpReq) out.push({ key: 'qp', skill: '', text: `${q.qpReq} quest points`, done: false })
  for (const id of q.requires || []) {
    const r = getQuest(id)
    if (r) out.push({ key: `q:${id}`, skill: '', text: r.name, done: questState(r.name) === 'have' })
  }
  return out
})
</script>

<script>
import { reactive as qtReactive } from 'vue'
// The quest last looked at, kept while the site is open.
const QT_QUESTS = qtReactive({ id: '' })
</script>
