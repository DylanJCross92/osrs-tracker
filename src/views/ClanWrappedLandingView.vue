<template>
  <article class="cwl">
    <header class="cwl-hero">
      <span class="cwl-twink is-a" aria-hidden="true" /><span class="cwl-twink is-b" aria-hidden="true" /><span class="cwl-twink is-c" aria-hidden="true" /><span class="cwl-twink is-d" aria-hidden="true" />
      <div class="cwl-text">
        <p class="cwl-kicker">Clan Wrapped {{ season }} · Free</p>
        <h1>See your clan's <span class="cwl-shine">year in review</span></h1>
        <p class="cwl-lead">{{ page.lead }}</p>

        <form class="cwl-form" novalidate @submit.prevent="submit">
          <template v-if="!preview">
            <label class="cwl-field">
              <span class="sr-only">Wise Old Man group link or number</span>
              <input ref="groupInput" v-model="group" type="text" name="wom-group" autocomplete="off" placeholder="wiseoldman.net/groups/1234" data-1p-ignore :disabled="busy" />
            </label>
            <button class="btn btn-primary" type="submit" :disabled="busy || !group.trim()">{{ busy ? 'Checking…' : page.cta.label }}</button>
          </template>

          <div v-else class="cwl-preview" role="status">
            <b>{{ preview.name }}</b>
            <span>{{ preview.memberCount }} {{ preview.memberCount === 1 ? 'member' : 'members' }}<template v-if="preview.foundedAt"> · founded {{ foundedText }}</template><template v-if="preview.moderators">, {{ preview.moderators }} will be {{ preview.moderators === 1 ? 'a moderator' : 'moderators' }}</template></span>
            <small v-if="preview.skipped">{{ preview.skipped }} {{ preview.skipped === 1 ? 'name' : 'names' }} cannot be used and will be left out.</small>
            <small v-if="preview.importAs" class="cwl-ok">You can import this as {{ preview.importAs }}.</small>
            <small v-else-if="!preview.blocked">You become the owner of this clan on TickGains. Your Wise Old Man group is only read.</small>
            <p v-if="preview.blocked" class="auth-error cwl-blocked" role="alert">{{ preview.blocked.message }}<template v-if="preview.blocked.reason === 'claim'">{{ ' ' }}<RouterLink to="/">Claim your player</RouterLink></template></p>
            <span class="cwl-preview-actions">
              <button v-if="!preview.blocked" class="btn btn-primary" type="button" :disabled="busy" @click="start">{{ busy ? 'Importing…' : `Import ${preview.memberCount} ${preview.memberCount === 1 ? 'member' : 'members'} and see the year` }}</button>
              <button class="btn btn-ghost" type="button" :disabled="busy" @click="changeGroup">Use a different group</button>
            </span>
          </div>
        </form>
        <p v-if="error" class="auth-error cwl-error" role="alert">{{ error }}</p>
        <ul class="cwl-ticks" aria-label="Good to know">
          <li>Free</li>
          <li>Your group is not changed</li>
          <li>Takes about a minute</li>
        </ul>

        <div v-if="mine.length" class="cwl-mine">
          <span>Already have a clan here?</span>
          <RouterLink v-for="c in mine" :key="c.slug" :to="{ name: 'clanWrapped', params: { slug: c.slug } }">{{ c.name }}{{ c.name.endsWith('s') ? '\'' : '\'s' }} year</RouterLink>
        </div>
      </div>

      <div class="cwl-fan" aria-hidden="true">
        <div class="cwl-card is-1">
          <p class="cwl-card-k">The awards</p>
          <ul>
            <li v-for="a in awardPeek" :key="a.title"><span class="cwl-ico"><ClanWrappedIcon :name="a.icon" /></span><span><b>{{ a.title }}</b><small>{{ a.who }}</small></span></li>
          </ul>
        </div>
        <div class="cwl-card is-2">
          <span class="cwl-tag">Example</span>
          <p class="cwl-card-k">Clan Wrapped {{ season }}</p>
          <b class="cwl-card-num">{{ bigXp }}</b>
          <span class="cwl-card-unit">XP together as a clan</span>
          <ol class="cwl-mini-podium">
            <li v-for="g in miniPodium" :key="g.place" :class="`p${g.place}`"><i>{{ g.place }}</i><span>{{ g.name }}</span><b>{{ g.xp }}</b></li>
          </ol>
        </div>
        <div class="cwl-card is-3">
          <p class="cwl-card-k">Achievements</p>
          <ul>
            <li v-for="a in achPeek" :key="a.title"><span class="cwl-ico"><ClanWrappedIcon :name="a.icon" /></span><span><b>{{ a.title }}</b><span class="cwy-pips"><i v-for="n in 5" :key="n" :class="{ on: n <= a.level }" /></span></span></li>
          </ul>
        </div>
      </div>
    </header>

    <section class="cwl-example" aria-labelledby="cwl-shows-h">
      <p class="cwl-kicker">What you get</p>
      <h2 id="cwl-shows-h">A year of your clan, as a page you can share</h2>
      <p class="cwl-sub">{{ page.shows.lead }} This is a made-up clan, drawn exactly like yours will be.</p>
      <ClanWrappedExample />
      <button class="btn btn-primary cwl-again" type="button" @click="focusForm">{{ page.cta.label }} <span aria-hidden="true">→</span></button>
    </section>

    <section aria-labelledby="cwl-how-h">
      <h2 id="cwl-how-h">How to get your clan's Wrapped</h2>
      <ol class="cwl-steps">
        <li v-for="(s, i) in page.steps" :key="s.title"><i>{{ i + 1 }}</i><h3>{{ s.title }}</h3><p>{{ s.text }}</p></li>
      </ol>
    </section>

    <section class="cwl-faq" aria-labelledby="cwl-faq-h">
      <h2 id="cwl-faq-h">Common questions</h2>
      <details v-for="f in page.faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
    </section>

    <section class="cwl-end">
      <h2>Ready to see your clan's year?</h2>
      <button class="btn btn-primary" type="button" @click="focusForm">{{ page.cta.label }} <span aria-hidden="true">→</span></button>
    </section>
  </article>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { useAuth, waitForAuth } from '@/composables/useAuth'
import { askSignIn } from '@/composables/useSignInPrompt'
import ClanWrappedExample from '@/components/clans/ClanWrappedExample.vue'
import ClanWrappedIcon from '@/components/clans/ClanWrappedIcon.vue'
import { CLAN_WRAPPED_PAGE } from '@/data/clanWrappedPage'
import { EXAMPLE_CLAN } from '@/data/clanWrappedExample'
import { formatXp } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { setPageMeta } from '@/utils/pageMeta'
import { wrappedSeason } from '@/utils/wrapped'
import '@/assets/css/clan-wrapped-landing.css'

// The front door for a clan's year in review. Paste a Wise Old Man group; signed out, a window says why an account is needed and brings the visitor back
// here with the group filled in; signed in, the group is checked, imported, and the clan's Wrapped opens.
const page = CLAN_WRAPPED_PAGE
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })

const route = useRoute()
const router = useRouter()
const { loggedIn } = useAuth()
const season = wrappedSeason().year

// The three little cards beside the box are drawn from the same made-up clan as the example below.
const bigXp = formatXp(EXAMPLE_CLAN.totalXp)
const miniPodium = [EXAMPLE_CLAN.podium[1], EXAMPLE_CLAN.podium[0], EXAMPLE_CLAN.podium[2]]
const awardPeek = EXAMPLE_CLAN.awards.slice(0, 3)
const achPeek = EXAMPLE_CLAN.achievements.slice(0, 3)

const group = ref('')
const preview = ref(null)
const busy = ref(false)
const error = ref('')
const mine = ref([])
const groupInput = ref(null)

const foundedText = computed(() => (preview.value?.foundedAt ? new Date(preview.value.foundedAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''))
const focusForm = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
  nextTick(() => groupInput.value?.focus({ preventScroll: true }))
}
const changeGroup = () => {
  preview.value = null
  error.value = ''
  nextTick(() => groupInput.value?.focus())
}

async function submit() {
  const input = group.value.trim()
  if (busy.value || !input) return
  error.value = ''
  if (!loggedIn.value) {
    // Say why before asking: the clan belongs to an account. The group comes back with the visitor.
    askSignIn({
      title: 'Log in to see your clan\'s year',
      text: 'Your clan is kept on your TickGains account, with you as its owner, so you need to be logged in to bring it over and see its year.',
      points: ['Only a leader or moderator of the group can import it, using a player you have claimed', 'Your Wise Old Man group is only read, never changed', 'See the podium, awards and achievements of your clan'],
      next: `${page.path}?group=${encodeURIComponent(input)}&go=1`,
    })
    track('clan_wrapped_needs_account')
    return
  }
  await check(input)
}

// First the group is checked and what would come over is shown; the second press imports it.
async function check(input) {
  busy.value = true
  try {
    preview.value = await clansApi.importPreview(input)
    track('clan_wrapped_preview', { members: preview.value.memberCount })
  } catch (err) {
    preview.value = null
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}

async function start() {
  if (busy.value || !preview.value) return
  busy.value = true
  error.value = ''
  try {
    const clan = await clansApi.importStart(group.value.trim())
    track('clan_import', { members: clan.memberCount, from: 'clan_wrapped' })
    router.push({ name: 'clanWrapped', params: { slug: clan.slug } })
  } catch (err) {
    preview.value = null
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
    busy.value = false
  }
}

async function loadMine() {
  if (!loggedIn.value) {
    mine.value = []
    return
  }
  try {
    mine.value = ((await clansApi.mine()).clans || []).slice(0, 3)
  } catch {
    mine.value = []
  }
}

onMounted(async () => {
  const coming = typeof route.query.group === 'string' ? route.query.group : ''
  if (coming) group.value = coming
  await waitForAuth()
  loadMine()
  // Back from logging in with a group in hand: check it straight away (the import itself still waits for the press).
  if (coming && route.query.go && loggedIn.value) {
    router.replace({ name: 'clanWrappedLanding' })
    await check(coming)
  }
})
watch(loggedIn, loadMine)
</script>
