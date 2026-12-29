<template>
  <div ref="root" class="clan cwy">
    <section v-if="loading" class="cwy-sk dash-sk" aria-busy="true" aria-label="Loading the clan's year">
      <div class="cwy-sk-head"><span class="sk sk-w40">Clan</span><b class="sk sk-w60">Clan Wrapped 2026</b></div>
      <div class="cwy-sk-hero"><b class="sk sk-w60">000M XP</b><span class="sk cwy-sk-pic" /></div>
      <div v-for="n in 3" :key="n" class="cwy-sk-row"><span class="sk sk-w40">Section</span><span class="sk sk-w80">Details of the section</span></div>
    </section>

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Clan not found</h1>
      <p>That clan does not exist, or the link is wrong.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clans' }">See clans</RouterLink>
    </section>

    <template v-else>
      <header class="cwy-head">
        <RouterLink class="cmt-clan" :to="{ name: 'clan', params: { slug } }">← {{ clanName }}</RouterLink>
        <div class="cwy-title">
          <h1>Clan Wrapped {{ year }}</h1>
          <SiteSelect v-if="years.length > 1" class="cwy-pick" :model-value="year" :options="years.map((y) => ({ value: y, label: String(y) }))" aria-label="Year" @update:model-value="pick" />
        </div>
      </header>

      <p v-if="fillingText" class="cwy-filling" role="status">
        <span class="cwy-filling-dot" aria-hidden="true" />
        <span><b>Still gathering this clan's history.</b> {{ fillingText }} The numbers {{ w ? 'below grow' : 'show up here' }} as it comes in, and this page updates by itself.</span>
      </p>

      <p v-if="!w" class="dash-empty">
        There is not a year to look back on yet. Once the clan's members have gained XP across a few weeks of {{ year }}, the year in review shows up here.
      </p>

      <template v-else>
        <section class="cwy-hero" aria-label="The clan's year in short">
          <div class="cwy-big">
            <span class="cwy-kicker">{{ w.clan.name }} gained</span>
            <b class="cwy-num" :aria-label="formatXp(w.totalXp)">{{ shownXp }}</b>
            <span class="cwy-unit">XP together in {{ year }}</span>
            <p class="cwy-equiv">{{ maxedLine(w.totalXp) }}</p>
            <p class="cwy-identity"><b>{{ identity.label }}.</b> {{ identity.line }}</p>
            <dl class="cwy-facts">
              <div><dd>{{ w.activeMembers.toLocaleString('en-US') }}<small v-if="w.memberCount > w.activeMembers"> of {{ w.memberCount.toLocaleString('en-US') }}</small></dd><dt>{{ w.activeMembers === 1 ? 'member' : 'members' }} gaining</dt></div>
              <div v-if="w.totals.levels"><dd>{{ w.totals.levels.toLocaleString('en-US') }}</dd><dt>levels gained</dt></div>
              <div v-if="w.totals.ninetyNines"><dd>{{ w.totals.ninetyNines.toLocaleString('en-US') }}</dd><dt>{{ w.totals.ninetyNines === 1 ? 'level 99' : 'level 99s' }}</dt></div>
              <div v-if="w.totals.kills"><dd>{{ w.totals.kills.toLocaleString('en-US') }}</dd><dt>boss kills</dt></div>
              <div v-if="w.newMembers"><dd>{{ w.newMembers.toLocaleString('en-US') }}</dd><dt>{{ w.newMembers === 1 ? 'new member' : 'new members' }}</dt></div>
            </dl>
          </div>
          <div class="cwy-share">
            <SharePreview :src="imageUrl" :alt="`${w.clan.name}'s ${year} Clan Wrapped`" :filename="`tickgains-clan-wrapped-${year}.png`" loading-text="Drawing the clan's year…" @download="sent('download')" />
            <div class="cwy-btns">
              <CopyButton class="btn btn-primary" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <a class="btn btn-ghost" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
            </div>
          </div>
        </section>

        <section class="cwy-sec cwy-rise" aria-labelledby="cwy-gainers-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-gainers-h" class="sec-title">The podium</h2>
            <p class="cl-sec-blurb">Who put the most XP in over the year<template v-if="w.memberCount > 10">, out of {{ w.memberCount.toLocaleString('en-US') }} members</template>.</p>
            <a v-if="w.roster.length > 10" class="cwy-jump" href="#cwy-everyone-h" @click.prevent="jump('cwy-everyone-h')">Find yourself in the list</a>
          </header>
          <div>
            <ol class="cwy-podium" aria-label="The top three">
              <li v-for="g in podium" :key="g.username" :class="`p${g.place}`">
                <span class="cwy-medal">{{ g.place }}</span>
                <span class="cwy-face big"><PlayerAvatar :name="g.username" /></span>
                <RouterLink class="cwy-name" :to="{ name: 'playerDetail', params: { username: g.username } }">{{ g.displayName }}</RouterLink>
                <b class="cwy-val">+{{ formatXp(g.xp) }}</b>
                <span v-if="g.skill" class="cwy-chip"><img :src="skillIconSrc(g.skill)" alt="" width="16" height="16" />{{ g.skill }}</span>
                <i class="cwy-step" aria-hidden="true" />
              </li>
            </ol>
            <ol v-if="w.topGainers.length > 3" class="cwy-rank" start="4">
              <li v-for="(g, i) in w.topGainers.slice(3)" :key="g.username" class="cwy-rank-row">
                <span class="cwy-pos">{{ i + 4 }}</span>
                <RouterLink class="cwy-name" :to="{ name: 'playerDetail', params: { username: g.username } }">{{ g.displayName }}</RouterLink>
                <span class="cwy-bar" aria-hidden="true"><i :style="{ width: barWidth(g.xp, w.topGainers[0].xp) }" /></span>
                <span class="cwy-val">+{{ formatXp(g.xp) }}</span>
              </li>
            </ol>
          </div>
        </section>

        <section v-if="w.awards.length" class="cwy-sec cwy-rise" aria-labelledby="cwy-awards-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-awards-h" class="sec-title">The awards</h2>
            <p class="cl-sec-blurb">{{ w.awards.length }} things someone did best this year. Each one goes to a different member where it can.</p>
          </header>
          <ul class="cwy-awards">
            <li v-for="a in awards" :key="a.key" class="cwy-award">
              <span class="cwy-award-ico"><ClanWrappedIcon :name="a.copy.icon" /></span>
              <span class="cwy-award-main">
                <b>{{ a.copy.title }}</b>
                <span class="cwy-award-blurb">{{ a.copy.blurb }}</span>
                <span class="cwy-award-who">
                  <span class="cwy-face"><PlayerAvatar :name="a.winner.username || a.winner.displayName" /></span>
                  <RouterLink v-if="a.winner.username" class="cwy-name" :to="{ name: 'playerDetail', params: { username: a.winner.username } }">{{ a.winner.displayName }}</RouterLink>
                  <span v-else class="cwy-name">{{ a.winner.displayName }}</span>
                </span>
                <span class="cwy-award-val">{{ a.copy.text(a) }}</span>
              </span>
            </li>
          </ul>
        </section>

        <section class="cwy-sec cwy-rise" aria-labelledby="cwy-ach-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-ach-h" class="sec-title">Clan achievements</h2>
            <p class="cl-sec-blurb">What the whole clan unlocked together, in five tiers.</p>
            <p class="cwy-tally"><b>{{ tiersWon }}</b> of {{ tiersAll }} tiers unlocked<span class="cwy-tally-bar" aria-hidden="true"><i :style="{ width: `${Math.round((tiersWon / tiersAll) * 100)}%` }" /></span></p>
          </header>
          <ul class="cwy-ach">
            <li v-for="a in achievements" :key="a.key" class="cwy-ach-item" :class="{ locked: !a.level, maxed: a.next == null }">
              <span class="cwy-ach-ico"><ClanWrappedIcon :name="a.copy.icon" /></span>
              <span class="cwy-ach-main">
                <b>{{ a.copy.title }}</b>
                <span class="cwy-ach-tier">{{ a.level ? `${TIER_NAMES[a.level]} · ` : '' }}{{ achievementValue(a, a.value) }} {{ a.copy.unit }}</span>
                <span class="cwy-pips" :aria-label="`${a.level} of 5 tiers`"><i v-for="n in 5" :key="n" :class="{ on: n <= a.level }" /></span>
                <span class="cwy-ach-next">{{ a.next == null ? 'Every tier unlocked' : `Next: ${achievementValue(a, a.next)} (${achievementProgress(a)}%)` }}</span>
              </span>
            </li>
          </ul>
        </section>

        <section v-if="w.skills.length" class="cwy-sec cwy-rise" aria-labelledby="cwy-skills-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-skills-h" class="sec-title">What the clan trained</h2>
            <p class="cl-sec-blurb">Where the XP went, and who led each skill.</p>
          </header>
          <div>
            <p class="cwy-identity big"><b>{{ identity.label }}.</b> {{ identity.line }}</p>
            <ol class="cwy-rank">
              <li v-for="s in w.skills" :key="s.name" class="cwy-rank-row is-skill">
                <img class="cwy-icon" :src="skillIconSrc(s.name)" alt="" width="24" height="24" />
                <span class="cwy-name">{{ s.name }}</span>
                <span class="cwy-bar" aria-hidden="true"><i :style="{ width: barWidth(s.xp, w.skills[0].xp) }" /></span>
                <span class="cwy-val">{{ formatXp(s.xp) }}<small>{{ s.share }}%</small></span>
                <span v-if="s.top" class="cwy-note">led by {{ s.top.displayName }} ({{ formatXp(s.top.xp) }})</span>
              </li>
            </ol>
          </div>
        </section>

        <section v-if="w.calendar.some((n) => n > 0)" class="cwy-sec cwy-rise" aria-labelledby="cwy-year-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-year-h" class="sec-title">The year at a glance</h2>
            <p class="cl-sec-blurb">Every day of {{ year }}, shaded by the XP the clan gained.</p>
            <ul v-if="highlights.length" class="cwy-callouts">
              <li v-for="h in highlights" :key="h.label"><span>{{ h.label }}</span><b>{{ h.value }}</b><small>{{ h.note }}</small></li>
            </ul>
          </header>
          <ClanWrappedYear :year="year" :calendar="w.calendar" :months="w.months" :weekdays="w.weekdays" />
        </section>

        <section v-if="w.bosses.length" class="cwy-sec cwy-rise" aria-labelledby="cwy-boss-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-boss-h" class="sec-title">Bosses and clues</h2>
            <p class="cl-sec-blurb">{{ w.totals.kills.toLocaleString('en-US') }} boss kills<template v-if="w.totals.clues"> and {{ w.totals.clues.toLocaleString('en-US') }} clue scrolls</template> between you.</p>
          </header>
          <ol class="cwy-rank">
            <li v-for="b in w.bosses" :key="b.name" class="cwy-rank-row is-skill">
              <img v-if="activityIcon(b.name)" class="cwy-icon" :src="activityIcon(b.name)" alt="" width="24" height="24" />
              <span v-else class="cwy-icon" />
              <span class="cwy-name">{{ b.name }}</span>
              <span class="cwy-bar" aria-hidden="true"><i :style="{ width: barWidth(b.kills, w.bosses[0].kills) }" /></span>
              <span class="cwy-val">{{ b.kills.toLocaleString('en-US') }}</span>
              <span v-if="b.top" class="cwy-note">most by {{ b.top.displayName }} ({{ b.top.kills.toLocaleString('en-US') }})</span>
            </li>
          </ol>
        </section>

        <section v-if="w.competitions.count || w.bingos.count" class="cwy-sec cwy-rise" aria-labelledby="cwy-comp-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-comp-h" class="sec-title">Races and bingos</h2>
            <p class="cl-sec-blurb">{{ w.competitions.count + w.bingos.count }} finished this year.</p>
          </header>
          <div>
            <ul v-if="w.competitions.list.length" class="cwy-events">
              <li v-for="c in w.competitions.list" :key="c.title">
                <b>{{ c.title }}</b>
                <span>{{ c.entrants.toLocaleString('en-US') }} {{ c.entrants === 1 ? 'racer' : 'racers' }}</span>
                <span v-if="c.winner" class="cwy-event-win"><ClanWrappedIcon name="trophy" />{{ c.winner }}<small v-if="c.gain">+{{ formatXp(c.gain) }}</small></span>
              </li>
            </ul>
            <p v-if="w.bingos.winners.length" class="cwy-event-line">Bingo won by {{ w.bingos.winners.map((x) => `${x.name} (${x.title})`).join(', ') }}.</p>
          </div>
        </section>

        <section v-if="w.roster.length > 3" class="cwy-sec cwy-rise" aria-labelledby="cwy-everyone-h">
          <header class="cwy-sec-head">
            <h2 id="cwy-everyone-h" class="sec-title">Everyone</h2>
            <p class="cl-sec-blurb">All {{ w.roster.length.toLocaleString('en-US') }} members who gained XP in {{ year }}. Find yourself and see where you ranked.</p>
          </header>
          <ClanWrappedRoster :roster="w.roster" :year="year" />
        </section>
      </template>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import ClanWrappedIcon from '@/components/clans/ClanWrappedIcon.vue'
import ClanWrappedRoster from '@/components/clans/ClanWrappedRoster.vue'
import ClanWrappedYear from '@/components/clans/ClanWrappedYear.vue'
import CopyButton from '@/components/CopyButton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import SiteSelect from '@/components/SiteSelect.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import SharePreview from '@/components/SharePreview.vue'
import { useToast } from '@/composables/useToast'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { activityIcon } from '@/utils/hiscoreActivities'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { ACHIEVEMENT_COPY, AWARDS, TIER_NAMES, achievementProgress, achievementValue, identityOf, maxedLine } from '@/utils/clanWrappedText'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/clan.css'
import '@/assets/css/clan-wrapped.css'

// A clan's year in review: the XP the members gained together, who gained most, what they trained and killed, and the moments that stood out,
// with a picture to share. Public, like the clan page. The numbers come from the clan's members as they are today.
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const slug = computed(() => String(route.params.slug))

const loading = ref(true)
const notFound = ref(false)
const year = ref(Number(route.query.year) || null)
const w = ref(null)
const filling = ref({ members: 0, adding: 0 })
const clanName = ref('')

// Only the years the clan has something from (the server says which); the tabs are left out when there is just one.
const years = ref([])

// Said while an import from Wise Old Man is still adding people or fetching their past XP.
const fillingText = computed(() => {
  const { members, adding } = filling.value
  const parts = []
  if (adding) parts.push(`${adding.toLocaleString('en-US')} ${adding === 1 ? 'member is' : 'members are'} still being added.`)
  if (members) parts.push(`${members.toLocaleString('en-US')} ${members === 1 ? 'member\'s' : 'members\''} past XP is still on its way.`)
  return parts.join(' ')
})

let timer = null
const stopPolling = () => {
  clearInterval(timer)
  timer = null
}

// quiet: refresh the numbers without the loading state (while an import is still filling in).
async function load(quiet = false) {
  if (!quiet) loading.value = true
  try {
    const res = await clansApi.wrapped(slug.value, year.value)
    year.value = res.year
    years.value = Array.isArray(res.years) && res.years.length ? res.years : [res.year]
    w.value = res.wrapped
    filling.value = res.filling || { members: 0, adding: 0 }
    if (fillingText.value && !timer) timer = setInterval(() => load(true), 60_000)
    else if (!fillingText.value) stopPolling()
    // The name comes from the year in review when there is one, else from the clan itself.
    clanName.value = res.wrapped?.clan.name || (await clansApi.get(slug.value)).clan.name
    setPageMeta({
      title: `${clanName.value} Clan Wrapped ${year.value}`,
      description: `${clanName.value}'s ${year.value} on TickGains: the XP the clan gained together, top gainers, most trained skills and biggest bosses.`,
      noindex: true,
    })
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound.value = true
    else if (!quiet) w.value = null
  } finally {
    loading.value = false
  }
}

function pick(y) {
  year.value = y
  router.replace({ query: { year: y } })
  load()
}

const barWidth = (n, top) => `${Math.max(Math.round((n / (top || 1)) * 100), 3)}%`

const dayText = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' })
const highlights = computed(() => {
  if (!w.value) return []
  const list = []
  if (w.value.busiestDay) list.push({ label: 'Busiest day', value: dayText(w.value.busiestDay.day), note: `${formatXp(w.value.busiestDay.xp)} XP in a day` })
  if (w.value.busiestMonth) list.push({ label: 'Busiest month', value: w.value.busiestMonth.name, note: `${formatXp(w.value.busiestMonth.xp)} XP` })
  return list
})

const identity = computed(() => identityOf(w.value?.identity))
const podium = computed(() => {
  const top = (w.value?.topGainers || []).slice(0, 3).map((g, i) => ({ ...g, place: i + 1 }))
  // Second place stands on the left of the winner, third on the right.
  return top.length === 3 ? [top[1], top[0], top[2]] : top
})
const awards = computed(() => (w.value?.awards || []).filter((a) => AWARDS[a.key]).map((a) => ({ ...a, copy: AWARDS[a.key] })))
const achievements = computed(() => (w.value?.achievements || []).filter((a) => ACHIEVEMENT_COPY[a.key]).map((a) => ({ ...a, copy: ACHIEVEMENT_COPY[a.key] })))
const tiersWon = computed(() => achievements.value.reduce((n, a) => n + a.level, 0))
const tiersAll = computed(() => achievements.value.length * 5)

// The big number counts up when the page opens (not for people who ask for less motion).
const shownXp = ref('')
let frame = 0
function countUp(target) {
  cancelAnimationFrame(frame)
  const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (calm || typeof requestAnimationFrame !== 'function') {
    shownXp.value = formatXp(target)
    return
  }
  const began = performance.now()
  const tick = (now) => {
    const t = Math.min((now - began) / 1400, 1)
    shownXp.value = formatXp(Math.round(target * (1 - Math.pow(1 - t, 3))))
    if (t < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

// Sections slide in as they come into view. Without IntersectionObserver (or with less motion asked for) everything just shows.
const root = ref(null)
let seen = null
async function reveal() {
  await nextTick()
  const els = root.value ? [...root.value.querySelectorAll('.cwy-rise:not(.in)')] : []
  if (typeof IntersectionObserver !== 'function' || (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    els.forEach((el) => el.classList.add('in'))
    return
  }
  root.value.classList.add('cwy-anim')
  seen?.disconnect()
  seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        e.target.classList.add('in')
        seen.unobserve(e.target)
      }),
    { rootMargin: '0px 0px -8% 0px' },
  )
  els.forEach((el) => seen.observe(el))
}
let counted = false
let viewed = ''
watch(w, (v) => {
  if (!v) return
  const key = `${slug.value}:${year.value}`
  if (viewed !== key) {
    viewed = key
    track('clan_wrapped_view', { item: slug.value.toLowerCase(), year: v.year ?? year.value })
  }
  // Only the first reading counts up; the quiet refreshes while an import fills in just show the new number.
  if (counted) shownXp.value = formatXp(v.totalXp)
  else countUp(v.totalXp)
  counted = true
  reveal()
})

const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

const imageUrl = computed(() => `${clansApi.wrappedImageUrl(slug.value, year.value)}${year.value ? '&' : '?'}v=${Date.now()}`)
const link = computed(() => clansApi.wrappedPageUrl(slug.value, year.value))
const text = computed(() => (w.value ? `${w.value.clan.name} gained ${formatXp(w.value.totalXp)} XP together in ${year.value}. Here is the clan's year on TickGains.` : ''))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS,ClanWrapped`)
// `item` is the clan's address, so the Sharing report adds a share and the visits it brings on one line.
const sent = (method) => track('clan_wrapped_share', { method, item: slug.value.toLowerCase() })

async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(link.value)
    showToast('Link copied!')
    return true
  } catch {
    showToast('Could not copy the link.')
    return false
  }
}

onMounted(() => load())
onBeforeUnmount(() => {
  stopPolling()
  cancelAnimationFrame(frame)
  seen?.disconnect()
})
</script>
