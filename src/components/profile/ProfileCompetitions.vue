<template>
  <section class="pc ach-section" aria-labelledby="pc-h">
    <div class="pc-head">
      <h3 id="pc-h" class="sec-title">Competitions</h3>
      <p v-if="competed">Every competition finished with other players, counted for good.</p>
      <p v-else>No competition finished yet. <RouterLink :to="{ name: 'clans' }">Join this week's race</RouterLink> and your first result lands here.</p>
    </div>

    <dl v-if="competed" class="pc-stats">
      <div><dt>Wins</dt><dd>{{ record.wins }}</dd></div>
      <div><dt>Podiums</dt><dd>{{ record.podiums }}</dd></div>
      <div><dt>Entered</dt><dd>{{ record.played }}</dd></div>
      <div><dt>Best finish</dt><dd>{{ best || '-' }}</dd></div>
      <div><dt>Win streak</dt><dd>{{ record.streak.longest || '-' }}</dd></div>
      <div><dt>XP gained</dt><dd>{{ formatXp(record.totalXp) }}</dd></div>
    </dl>

    <ul class="pc-badges">
      <li v-for="a in record.achievements" :key="a.key" class="pc-badge" :class="[`is-${a.kind}`, { earned: a.earned }]">
        <span class="pc-ico" aria-hidden="true">
          <img v-if="a.kind === 'skill' && a.skill" :src="skillIconSrc(a.skill)" alt="" width="28" height="28" />
          <svg v-else viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path v-for="d in ICONS[a.kind] || ICONS.trophy" :key="d" :d="d" /></svg>
        </span>
        <span class="pc-text">
          <b>{{ a.title }}</b>
          <small>{{ badgeNote(a) }}</small>
        </span>
      </li>
    </ul>

    <div v-if="record.recent.length" class="pc-recent">
      <h4>Recent results</h4>
      <ol>
        <li v-for="r in record.recent" :key="r.id">
          <RouterLink :to="{ name: 'competition', params: { id: r.id } }">
            <span class="pc-place" :class="{ gold: r.rank === 1 && r.gain > 0 }">{{ ordinal(r.rank) }}</span>
            <span class="pc-what"><b>{{ r.title }}</b><small>{{ r.label }} · {{ r.clanName }} · {{ r.of }} players</small></span>
            <span class="pc-gain">+{{ formatXp(r.gain) }}{{ r.xp === false ? '' : ' XP' }}</span>
            <span class="pc-date">{{ day(r.endsAt) }}</span>
          </RouterLink>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { badgeNote, bestFinishText, hasCompeted, ordinal } from '@/utils/competitionRecord'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

// The competition part of the Achievements tab: lifetime figures, a badge for each thing won (the ones not won yet are dimmed, with what
// it takes) and the latest results. Everything comes from finished competitions, so none of it can be claimed without winning it.
const props = defineProps({ record: { type: Object, required: true } })

const ICONS = {
  trophy: ['M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3'],
  medal: ['M7.2 15 2.7 7.1a2 2 0 01.1-2.2L4.4 2.8A2 2 0 016 2h12a2 2 0 011.6.8l1.6 2.1a2 2 0 01.1 2.2L16.8 15', 'M11 12 5.1 2.2M13 12l5.9-9.8M8 7h8', 'M12 12a5 5 0 100 10 5 5 0 000-10z'],
  ribbon: ['M12 2a6 6 0 100 12 6 6 0 000-12z', 'M15.5 12.9 17 22l-5-3-5 3 1.5-9.1'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
  flame: ['M8.5 14.5A2.5 2.5 0 0011 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 002.5 2.5z'],
  skill: ['M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3'],
}
const competed = computed(() => hasCompeted(props.record))
const best = computed(() => bestFinishText(props.record.best))
const day = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
</script>
