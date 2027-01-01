<template>
  <!-- What happened to them, as one timeline: the player's picture on a rail, what happened and how long ago, and the detail under it.
       A 🎉 on every line. The whole week, scrolled inside the card so a long list never pushes the page down. -->
  <div class="fol-acts" role="region" aria-label="Recent activity" tabindex="0">
    <ul class="fol-list">
      <li v-for="item in activity.items" :key="lineKey(item)" class="fol-act">
        <!-- The player's picture sits on the rail; it opens the profile too, and the title is the link the keyboard reaches (its press area is the whole row). -->
        <RouterLink class="tav-link fol-face ftl-node" :to="{ name: 'playerDetail', params: { username: item.username } }" tabindex="-1" aria-hidden="true">
          <ThemedAvatar frame="ftl-avatar" :name="item.username" />
        </RouterLink>
        <div class="fol-main">
          <div class="ftl-head">
            <p class="ftl-what">
              <RouterLink class="fol-line" :to="{ name: 'playerDetail', params: { username: item.username } }"><b>{{ item.displayName }}</b><span v-if="isFriend(item.username)" class="sg-friend" title="You and this player are friends">Friend</span> <template v-for="(part, i) in gains(item.text)" :key="i"><span v-if="part.up" class="fol-up">{{ part.text }}</span><template v-else>{{ part.text }}</template></template></RouterLink>
              <time v-if="item.at" class="ftl-ago" :datetime="item.at">{{ ago(item.at) }}</time>
              <span v-else class="ftl-ago">{{ dayLabel(item.day) }}</span>
            </p>
            <button type="button" class="fol-gz" :aria-pressed="item.cheered" :aria-label="cheerLabel(item)" :title="item.cheered ? 'You celebrated this' : 'Celebrate'" @click="celebrate(item)">
              <span aria-hidden="true">🎉</span><span v-if="item.cheers" class="fol-count">{{ item.cheers }}</span>
            </button>
          </div>
          <!-- An XP day: the skills it went into, each with its icon and what it gained (the wording in detail is for a server that does not send them). -->
          <p v-if="skillsOf(item).length" class="fol-sub ftl-skills"><span v-for="s in skillsOf(item)" :key="s.name" class="ftl-skill" :title="`${s.name}: +${formatXp(s.xp)} XP`"><img :src="skillIconSrc(s.name)" :alt="s.name" width="18" height="18" /><b class="fol-up">+{{ formatXp(s.xp) }}</b></span></p>
          <p v-else-if="item.detail" class="fol-sub"><template v-for="(part, i) in gains(item.detail)" :key="i"><span v-if="part.up" class="fol-up">{{ part.text }}</span><template v-else>{{ part.text }}</template></template></p>
        </div>
      </li>
    </ul>
  </div>
  <p v-if="gzError" class="fol-error" role="alert">{{ gzError }}</p>
</template>

<script setup>
import { ref } from 'vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import '@/assets/css/follow-timeline.css'
import { followsApi } from '@/api/follows'
import { addGameDays, formatGameDay } from '@/utils/gameDay'
import { SKILL_NAMES, formatXp, skillIconSrc } from '@/utils/osrsSkills'

// The activity lines of the Following card and of the people card on the home page: `activity` is { today, items } as the server sends it, and `friends`
// (lowercase names) says whose lines carry the small "Friend" mark, so a friend and someone you only follow are told apart at a glance.
const props = defineProps({
  activity: { type: Object, required: true },
  friends: { type: Object, default: () => new Set() },
})

const isFriend = (name) => props.friends.has(String(name).trim().toLowerCase())

function dayLabel(day) {
  const { today } = props.activity
  if (day === today) return 'Today'
  if (day === addGameDays(today, -1)) return 'Yesterday'
  return formatGameDay(day, { weekday: 'long' })
}
// XP gained is always green with a + before it: the "+273.5K XP" in a line, or the "+150.6K" after "Mostly Farming,".
function gains(text) {
  return String(text || '').split(/(\+[\d.,]+[KMB]?(?: XP)?)/).filter(Boolean).map((t) => ({ text: t, up: t.startsWith('+') }))
}
const lineKey = (item) => `${item.username}|${item.ref.type}|${item.ref.skill}|${item.ref.value}`
// The skills of an XP day, each with its XP (only real skills, so an icon always exists).
const skillsOf = (item) => (item.skills || []).filter((s) => SKILL_NAMES.includes(s.name) && s.xp > 0).slice(0, 3)
// How long ago, as a person would say it.
function ago(iso) {
  const minutes = Math.max(Math.floor((Date.now() - new Date(iso).getTime()) / 60_000), 0)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? '1 day ago' : `${days} days ago`
}
const cheerLabel = (item) => `${item.cheered ? 'You celebrated with' : 'Celebrate with'} ${item.displayName}${item.cheers ? `, ${item.cheers} so far` : ''}`
const gzError = ref('')
async function celebrate(item) {
  if (item.cheered) return
  const before = item.cheers
  Object.assign(item, { cheered: true, cheers: before + 1 })
  gzError.value = ''
  try {
    const res = await followsApi.gz({ username: item.username, ...item.ref })
    item.cheers = res.cheers
  } catch (err) {
    Object.assign(item, { cheered: false, cheers: before })
    gzError.value = err.message || 'That did not go through. Try again.'
  }
}
</script>
