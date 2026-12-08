<template>
  <div class="qtx">
    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Level and XP</h3></header>
      <div class="qt-pair">
        <label class="qt-field">
          <span>Level</span>
          <input ref="levelBox" :value="m.level" class="qt-input" type="text" inputmode="numeric" maxlength="3" placeholder="75" autocomplete="off" aria-label="Level" @input="onLevel($event.target.value)" />
        </label>
        <label class="qt-field">
          <span>XP</span>
          <input :value="m.xp" class="qt-input" type="text" inputmode="decimal" placeholder="1,210,421 or 13m" autocomplete="off" aria-label="XP" @input="onXp($event.target.value)" />
        </label>
      </div>

      <p v-if="m.bad" class="qt-hint is-bad" role="status">{{ m.bad }}</p>
      <div v-else-if="info" class="qt-result" role="status">
        <p class="qt-line">
          <template v-if="info.fromLevel"><b>Level {{ info.level }}</b> needs <b>{{ fmt(info.xp) }} XP</b></template>
          <template v-else>{{ fmt(info.xp) }} XP is <b>level {{ info.level }}</b></template>
          <CopyButton class="qt-copy" done-label="Copied" :action="() => copy(info.xp)">Copy XP</CopyButton>
        </p>
        <p v-if="info.nextXp != null" class="qt-sub">Level {{ info.level + 1 }} at {{ fmt(info.nextXp) }} XP, {{ fmt(info.toNext) }} to go</p>
        <p v-else class="qt-sub">That is the highest level.</p>
        <div v-if="info.progress != null && info.nextXp != null" class="qt-bar" aria-hidden="true"><span :style="{ width: `${Math.round(info.progress * 100)}%` }" /></div>
      </div>
      <p v-else class="qt-hint">Type a level to see its XP, or XP to see its level. Virtual levels go up to 126.</p>
    </section>

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>XP between two levels</h3></header>
      <div class="qt-pair">
        <label class="qt-field">
          <span>From</span>
          <input v-model.trim="m.from" class="qt-input" type="text" inputmode="numeric" maxlength="3" placeholder="75" autocomplete="off" aria-label="From level" />
        </label>
        <label class="qt-field">
          <span>To</span>
          <input v-model.trim="m.to" class="qt-input" type="text" inputmode="numeric" maxlength="3" placeholder="99" autocomplete="off" aria-label="To level" />
        </label>
      </div>
      <p v-if="between" class="qt-line qt-between" role="status">
        <span>{{ between.from }} to {{ between.to }} needs</span> <b>{{ fmt(between.xp) }} XP</b>
        <CopyButton class="qt-copy" done-label="Copied" :action="() => copy(between.xp)">Copy XP</CopyButton>
      </p>
    </section>

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Handy levels</h3></header>
      <ul class="qt-ref">
        <li v-for="r in rows" :key="r.level" :class="{ on: r.level === activeLevel }">
          <button type="button" @click="onLevel(String(r.level))"><span>Level {{ r.level }}</span><b>{{ fmt(r.xp) }}</b></button>
        </li>
      </ul>
      <RouterLink class="qt-more" :to="{ name: 'xpTable' }">Open the full XP table &rarr;</RouterLink>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/tools-qt-xp.css'
import CopyButton from '@/components/CopyButton.vue'
import { computed, onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { REFERENCE_LEVELS, levelInfo, parseAmount, parseLevel, xpBetween, xpInfo, MAX_XP } from '@/utils/quickTools'

// The XP table at hand: a level gives its XP, XP gives its level, and two levels give the XP between them. What was typed is kept while the
// site is open, so coming back to this tab finds it as it was.
const m = QT_XP_MEMORY
const levelBox = ref(null)
const { showToast } = useToast()
onMounted(() => {
  if (window.matchMedia?.('(hover: hover)')?.matches) levelBox.value?.focus({ preventScroll: true })
})

const fmt = (n) => Number(n).toLocaleString('en-US')

function onLevel(text) {
  m.level = String(text).replace(/\D/g, '').slice(0, 3)
  m.bad = ''
  m.last = 'level'
  if (!m.level) return void (m.xp = '')
  const lvl = parseLevel(m.level)
  if (lvl == null) {
    m.xp = ''
    m.bad = 'Levels go from 1 to 126.'
    return
  }
  m.xp = fmt(levelInfo(lvl).xp)
}
function onXp(text) {
  m.xp = text
  m.bad = ''
  m.last = 'xp'
  if (!String(text).trim()) return void (m.level = '')
  const xp = parseAmount(text)
  if (xp == null) {
    m.level = ''
    m.bad = 'Type XP as a number, like 1,210,421 or 13m.'
    return
  }
  if (xp > MAX_XP) {
    m.level = ''
    m.bad = `The most XP a skill can have is ${fmt(MAX_XP)}.`
    return
  }
  m.level = String(xpInfo(xp).level)
}

// What the two boxes say: a level (with its XP) or XP (with its level and how far through it is).
const info = computed(() => {
  if (m.bad) return null
  if (m.last === 'xp') {
    const xp = parseAmount(m.xp)
    if (xp == null || xp > MAX_XP) return null
    return { ...xpInfo(xp), fromLevel: false }
  }
  const lvl = parseLevel(m.level)
  if (lvl == null) return null
  const l = levelInfo(lvl)
  return { level: l.level, xp: l.xp, nextXp: l.nextXp, toNext: l.toNext, progress: null, fromLevel: true }
})
const activeLevel = computed(() => (info.value ? info.value.level : null))
const between = computed(() => {
  const a = parseLevel(m.from)
  const b = parseLevel(m.to)
  return a != null && b != null ? xpBetween(a, b) : null
})
const rows = computed(() => REFERENCE_LEVELS.map((level) => ({ level, xp: levelInfo(level).xp })))

async function copy(n) {
  try {
    await navigator.clipboard.writeText(String(n))
    showToast(`Copied ${fmt(n)}`)
    return true
  } catch {
    showToast('Could not copy. Select the number and copy it by hand.')
    return false
  }
}
</script>

<script>
// Shared by every open of the tool (a module-level object, so it outlives the component).
import { reactive as qtReactive } from 'vue'
const QT_XP_MEMORY = qtReactive({ level: '', xp: '', last: 'level', bad: '', from: '', to: '' })
</script>
