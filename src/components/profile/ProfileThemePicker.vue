<template>
  <aside ref="panel" class="tp" role="dialog" :aria-label="trying ? 'Try a profile theme' : 'Profile theme'">
    <header class="tp-head">
      <div>
        <h2>{{ trying ? 'Try a profile theme' : 'Profile theme' }}</h2>
        <p v-if="choices && trying">{{ unlockedCount }} of {{ THEMES.length + 1 }} unlocked on {{ displayName || username }}'s stats. Try any of them on.</p>
        <p v-else-if="choices">{{ unlockedCount }} of {{ THEMES.length + 1 }} unlocked. Try any of them on. Visitors see the one you save.</p>
      </div>
      <button class="btn-text" type="button" aria-label="Close" @click="cancel">✕</button>
    </header>

    <!-- The scene that goes with the pick, so it is seen without hunting down the page for it. -->
    <div v-if="sceneTheme" class="tp-scene"><ProfileThemeScene :theme="sceneTheme" compact /></div>

    <div class="tp-body">
      <p v-if="loadError" class="auth-error" role="alert">{{ loadError }}</p>
      <p v-else-if="!choices" class="tp-wait">Checking what you have unlocked…</p>
      <template v-else>
        <section v-for="g in groups" :key="g.key">
          <h3>{{ g.title }}<small v-if="g.note">{{ g.note }}</small></h3>
          <ul>
            <li v-for="o in g.options" :key="o.key">
              <button type="button" class="tp-row" :class="{ on: selected === o.key, locked: o.locked }" :aria-pressed="selected === o.key" :data-theme-key="o.key || 'classic'" @click="pick(o)">
                <span v-if="o.icon" class="tp-swatch tp-swatch-cape" aria-hidden="true"><img :class="{ 'is-mastery': o.mastery }" :src="o.icon" alt="" loading="lazy" referrerpolicy="no-referrer" /></span>
                <span v-else class="tp-swatch" :style="o.swatch" aria-hidden="true" />
                <span class="tp-name"><b>{{ o.name }}</b><small v-if="o.sub">{{ o.sub }}</small></span>
                <svg v-if="o.locked" class="tp-mark" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Locked"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>
                <span v-else-if="selected === o.key" class="tp-mark tp-tick" aria-hidden="true">✓</span>
              </button>
            </li>
          </ul>
        </section>
        <section>
          <h3>Skills<small>99 for the cape, 200M XP for the rarer one</small></h3>
          <ul>
            <li v-for="s in skills" :key="s.skill" class="tp-skill">
              <img :src="skillIconSrc(s.skill)" alt="" width="22" height="22" />
              <span class="tp-name"><b>{{ s.skill }}</b><small>{{ s.sub }}</small></span>
              <button v-for="o in s.options" :key="o.key" type="button" class="tp-tier" :class="{ on: selected === o.key, locked: o.locked }" :aria-pressed="selected === o.key" :aria-label="`${o.name} theme${o.locked ? ', locked' : ''}`" :data-theme-key="o.key" @click="pick(o)">
                <img class="tp-cape" :class="{ 'is-mastery': o.mastery }" :src="o.icon" alt="" height="24" loading="lazy" referrerpolicy="no-referrer" />{{ o.tier }}
                <svg v-if="o.locked" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>
              </button>
            </li>
          </ul>
        </section>
      </template>
    </div>

    <footer class="tp-foot">
      <p class="tp-hint" aria-live="polite">{{ hint }}</p>
      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
      <div>
        <button class="btn btn-ghost" type="button" @click="cancel">{{ trying ? 'Close' : 'Cancel' }}</button>
        <button v-if="trying" class="btn btn-primary" type="button" :disabled="!choices" @click="claim">{{ claimLabel }}</button>
        <button v-else class="btn btn-primary" type="button" :disabled="busy || !choices || selectedLocked || selected === saved" @click="save">{{ busy ? 'Saving…' : selectedLocked ? 'Locked' : 'Save theme' }}</button>
      </div>
    </footer>
  </aside>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { profilePageApi } from '@/api/profilePage'
import { useToast } from '@/composables/useToast'
import { THEMES, dressTheme, themeByKey, themeVars } from '@/data/profileThemes'
import { signatureOf } from '@/data/themeSignatures'
import { SKILL_GRID_ORDER, formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { useAvatarsStore } from '@/stores/avatars'

const ProfileThemeScene = defineAsyncComponent(() => import('@/components/profile/ProfileThemeScene.vue'))

// The theme picker. It sits beside the page without dimming it, so each pick is tried on the profile itself; nothing is kept until saved.
// Locked themes can be tried on too, but not saved. On an unclaimed profile anyone can try them against that player's stats, and the way to
// keep one is to claim it.
const props = defineProps({
  username: { type: String, required: true },
  // The theme the profile wears now (null for the site's own colours).
  current: { type: String, default: null },
  // 'owner' picks and saves; 'try' is anyone on an unclaimed profile.
  mode: { type: String, default: 'owner' },
  displayName: { type: String, default: '' },
  // The viewer has a claim on this profile waiting for its code to be checked.
  pending: { type: Boolean, default: false },
  // A theme to open on, when one in particular was offered.
  start: { type: String, default: '' },
})
// `preview` asks the page to try a theme on ('' for the site's own colours, null to stop previewing), and says whether it is still locked.
// `claim` leaves for the claim: { theme: the one to keep or '', picked: the one being tried, locked }.
const emit = defineEmits(['preview', 'saved', 'close', 'claim'])
const { showToast } = useToast()

const choices = ref(null)
const loadError = ref('')
const error = ref('')
const busy = ref(false)
const saved = props.current || ''
const selected = ref(saved)
const panel = ref(null)
const trying = computed(() => props.mode === 'try')

const swatch = (t) => {
  if (!t) return { background: 'linear-gradient(135deg, #f0c976 50%, #211c14 50%)' }
  const v = themeVars(t)
  return { background: `linear-gradient(135deg, ${v['--gold-bright']} 50%, ${v['--bg-glow']} 50%)` }
}
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1)
const unlocked = computed(() => new Set(choices.value?.unlocked || []))
const unlockedCount = computed(() => unlocked.value.size + 1)
const option = (t) => {
  const locked = !unlocked.value.has(t.key)
  const facts = choices.value.facts
  const earn = locked ? `${t.how} · ${t.progress(facts)}` : t.earned || ''
  // The cape in the tile is the one this player would wear (see dressTheme).
  const cape = dressTheme(t, facts.skills).cape
  return { key: t.key, name: t.name, locked, swatch: swatch(t), icon: cape?.icon || '', mastery: cape?.tier === 'mastery', sub: earn || capital(signatureOf(t)) }
}
const groups = computed(() => {
  const of = (group) => THEMES.filter((t) => t.group === group).map(option)
  const wins = choices.value.facts.fireWins || 0
  return [
    { key: 'open', title: 'For every claimed profile', options: [{ key: '', name: 'Classic gold', swatch: swatch(null), sub: '', locked: false }, ...of('open')] },
    { key: 'fire', title: 'Campfire wins', note: wins ? `You have won ${wins}` : '', options: of('fire') },
    { key: 'milestone', title: 'Milestones', options: of('milestone') },
  ]
})
// One line per skill: those with something unlocked first, then whoever is closest.
const skills = computed(() => {
  const facts = choices.value.facts
  return SKILL_GRID_ORDER.map((skill) => {
    const options = [
      { ...option(themeByKey(`skill99:${skill}`)), tier: '99' },
      { ...option(themeByKey(`skill200:${skill}`)), tier: '200M' },
    ]
    const xp = Number(facts.skills?.[skill]?.xp) || 0
    return { skill, options, xp, open: options.filter((o) => !o.locked).length, sub: `Level ${facts.skills?.[skill]?.level || 1} · ${formatXp(xp)} XP` }
  }).sort((a, b) => b.open - a.open || b.xp - a.xp)
})

// A theme already being worn is never treated as locked.
const isLocked = (key) => !!key && key !== saved && !!choices.value && !unlocked.value.has(key)
const selectedLocked = computed(() => isLocked(selected.value))
const sceneTheme = computed(() => (themeByKey(selected.value)?.scene ? dressTheme(themeByKey(selected.value), choices.value?.facts?.skills) : null))
const hint = computed(() => {
  if (!choices.value) return ''
  const theme = themeByKey(selected.value)
  // The name, and what it adds around the picture.
  const words = signatureOf(theme)
  const name = words ? `${theme.name}: ${words}` : theme?.name || 'Classic gold'
  if (selectedLocked.value) return `Previewing ${name}. ${theme.how} to unlock it. ${theme.progress(choices.value.facts)}.`
  if (trying.value) return selected.value ? `Trying on ${name}. It is unlocked on these stats.` : 'Pick a theme to try it on this profile.'
  return selected.value === saved ? `Wearing ${name}.` : `Trying on ${name}. Save to keep it.`
})

// The theme that would stay with the profile once claimed ('' when the pick is the plain one or still locked).
const keepable = computed(() => (selectedLocked.value ? '' : selected.value))
const claimLabel = computed(() => {
  if (props.pending) return keepable.value ? 'Finish claiming to keep it' : 'Finish claiming'
  return keepable.value ? 'Claim this profile to keep it' : 'Claim this profile'
})
let tried = false
function pick(o) {
  selected.value = o.key
  emit('preview', o.key, isLocked(o.key))
  if (o.key && o.key !== saved && !tried) {
    tried = true
    track('theme_try', { theme: o.key, locked: isLocked(o.key), mode: props.mode })
  }
}
function claim() {
  emit('claim', { theme: keepable.value, picked: selected.value, locked: selectedLocked.value })
}
/** Puts on the theme that was offered, and brings its row into view. */
async function startOn(key) {
  if (!key || !choices.value || !themeByKey(key)) return
  pick({ key })
  await nextTick()
  panel.value?.querySelector(`[data-theme-key="${key}"]`)?.scrollIntoView?.({ block: 'nearest' })
}
watch(() => props.start, startOn)
function cancel() {
  emit('preview', null)
  emit('close')
}
const avatars = useAvatarsStore()
async function save() {
  if (selectedLocked.value) return
  busy.value = true
  error.value = ''
  try {
    const page = await profilePageApi.save(props.username, { theme: selected.value })
    track('profile_theme', { theme: selected.value || 'classic' })
    showToast('Theme saved.')
    // Their picture wears it elsewhere on the site too.
    avatars.refresh()
    emit('saved', page)
    emit('preview', null)
    emit('close')
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Could not save the theme. Try again.'
  } finally {
    busy.value = false
  }
}

const onKey = (e) => e.key === 'Escape' && cancel()
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  // The floating buttons would sit on top of the panel's own.
  document.documentElement.classList.add('theme-picking')
  // On a phone the panel covers the lower part of the screen, so the picture and name are brought up above it to be dressed.
  if (window.matchMedia?.('(max-width: 720px)').matches) document.querySelector('.ph-main')?.scrollIntoView({ block: 'start' })
  try {
    choices.value = await profilePageApi.themes(props.username)
    startOn(props.start)
  } catch (err) {
    loadError.value = err instanceof ApiError ? err.message : 'Could not load the themes. Close this and try again.'
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.documentElement.classList.remove('theme-picking')
})
</script>
