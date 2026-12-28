<template>
  <article class="cwl">
    <header class="cwl-hero">
      <div class="cwl-text">
        <p class="cwl-kicker">Clan Wrapped {{ season }} · Free</p>
        <h1>{{ page.h1 }}</h1>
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
            <small>You become the owner of this clan on TickGains. Your Wise Old Man group is only read.</small>
            <span class="cwl-preview-actions">
              <button class="btn btn-primary" type="button" :disabled="busy" @click="start">{{ busy ? 'Importing…' : `Import ${preview.memberCount} ${preview.memberCount === 1 ? 'member' : 'members'} and see the year` }}</button>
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

      <div class="cwl-art" aria-hidden="true">
        <span class="cwl-tag">Example</span>
        <p class="cwl-art-kicker">Clan Wrapped {{ season }}</p>
        <b class="cwl-art-num">2.62B</b>
        <span class="cwl-art-unit">XP together as a clan</span>
        <ol class="cwl-art-podium">
          <li class="p2"><i>2</i><span>Slay king</span><b>+80.9M</b></li>
          <li class="p1"><i>1</i><span>Slayboy</span><b>+105.8M</b></li>
          <li class="p3"><i>3</i><span>Ghost king</span><b>+75M</b></li>
        </ol>
        <ul class="cwl-art-chips">
          <li>Iron will · 193 days</li>
          <li>Boss hunter · 33,915 kills</li>
          <li>39 of 55 tiers</li>
        </ul>
      </div>
    </header>

    <section aria-labelledby="cwl-shows-h">
      <h2 id="cwl-shows-h">{{ page.shows.heading }}</h2>
      <p class="cwl-sub">{{ page.shows.lead }}</p>
      <ul class="cwl-tiles">
        <li v-for="i in page.shows.items" :key="i.name"><b>{{ i.name }}</b><span>{{ i.text }}</span></li>
      </ul>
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
import { CLAN_WRAPPED_PAGE } from '@/data/clanWrappedPage'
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
      points: ['Your Wise Old Man group is only read, never changed', 'See the podium, awards and achievements of your clan', 'Run competitions and bingo for the clan afterwards'],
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
