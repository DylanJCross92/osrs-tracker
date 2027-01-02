<template>
  <!-- What the plan was made from: each quest with the levels the plan trains for it, the skills picked, and the items chased alongside -->
  <section v-if="quests.length || skills.length || items.length" class="pks" aria-label="What this plan is for">
    <h2>What this plan is for</h2>

    <div v-if="quests.length" class="pks-kind is-quests">
      <h3><PlanKindIcon kind="quests" />{{ quests.length === 1 ? 'Quest' : `Quests (${quests.length})` }}</h3>
      <ul>
        <!-- One line a quest; its levels open on demand -->
        <li v-for="q in quests" :key="q.slug">
          <details v-if="q.levels.length">
            <summary>
              <b>{{ q.name }}</b>
              <small>{{ q.levels.length }} skill{{ q.levels.length === 1 ? '' : 's' }} to train<template v-if="q.done"> · {{ q.done }} reached</template></small>
              <span class="pks-toggle">Levels<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></span>
            </summary>
            <ul class="pks-levels" :aria-label="`Levels for ${q.name}`">
              <li v-for="l in q.levels" :key="l.skill" :class="{ done: l.done }">
                <img :src="skillIconSrc(l.skill)" alt="" width="16" height="16" />{{ l.skill }} {{ l.level }}<span v-if="l.done" aria-label="reached">✓</span>
              </li>
            </ul>
          </details>
          <div v-else class="pks-met"><b>{{ q.name }}</b><small>No levels left to train for this one.</small></div>
        </li>
      </ul>
      <p class="pks-note">The plan trains the levels these ask for. Doing the quests, and the ones that lead up to them, is up to you.</p>
    </div>

    <div v-if="skills.length" class="pks-kind is-skills">
      <h3><PlanKindIcon kind="skills" />Skills you picked</h3>
      <ul class="pks-levels">
        <li v-for="s in skills" :key="s.skill" :class="{ done: s.done }">
          <img :src="skillIconSrc(s.skill)" alt="" width="16" height="16" />{{ s.skill }} to {{ s.level }}<span v-if="s.done" aria-label="reached">✓</span>
        </li>
      </ul>
    </div>

    <div v-if="items.length" class="pks-kind is-items">
      <h3><PlanKindIcon kind="items" />{{ items.length === 1 ? 'Item' : `Items (${items.length})` }}</h3>
      <ul>
        <li v-for="i in items" :key="i.id" class="pks-item">
          <ItemWiki :item="i.item" picture><RouterLink class="iw-go" :to="itemGoalTo(i.item)" tabindex="-1" aria-hidden="true"><ItemPicture :icon="i.item.icon || ''" :name="i.item.name" :size="28" width="28" height="28" /></RouterLink></ItemWiki>
          <span class="pks-name"><b><ItemWiki :item="i.item"><RouterLink class="iw-go" :to="itemGoalTo(i.item)">{{ i.name }}</RouterLink></ItemWiki></b><small>{{ i.source }}</small></span>
          <span v-if="i.got" class="pks-got">Completed ✓</span>
          <ItemDifficulty v-else :item="i.item" />
        </li>
      </ul>
      <p class="pks-note">Drops are luck, so items are not part of the finish date. <RouterLink :to="{ name: 'planner', hash: '#items' }">See your odds on My plan</RouterLink></p>
    </div>
  </section>
</template>

<script setup>
import '@/assets/css/plan-picks.css'
import { computed } from 'vue'
import PlanKindIcon from '@/components/planner/PlanKindIcon.vue'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import { itemGoalById } from '@/data/itemGoals'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import { itemGoalTo } from '@/utils/itemWiki'
import { getQuest } from '@/data/quests'
import { useItemGoals } from '@/composables/useItemGoals'
import { useRequirements } from '@/composables/useRequirements'
import ItemPicture from '@/components/ItemPicture.vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { MAX_XP, levelAtXp, xpAtLevel } from '@/utils/planner'
import { questRequirements } from '@/utils/requirementPlan'
import { rateText } from '@/utils/itemGoals'

const props = defineProps({
  // { quests, skills, items } as kept with the plan (utils/planPicks.js).
  picks: { type: Object, required: true },
  // The plan's goals as they started, and as they stand with the player's XP today.
  goals: { type: Array, required: true },
  liveGoals: { type: Array, required: true },
})

const { confirmations } = useRequirements()
const { goals: itemGoals } = useItemGoals()
const goalFor = (list, skill) => list.find((g) => g.skill === skill)
const reached = (skill, xp) => (goalFor(props.liveGoals, skill)?.currentXp ?? 0) >= xp

// The levels a quest asks for that this plan trains (a level already had when the plan was made is not listed).
const quests = computed(() =>
  props.picks.quests.map((slug) => {
    const levels = Object.entries(questRequirements(slug, confirmations.value).skills)
      .map(([skill, level]) => ({ skill, level: Math.min(level, 99), xp: Math.min(xpAtLevel(Math.min(level, 99)), MAX_XP) }))
      .filter((l) => {
        const goal = goalFor(props.goals, l.skill)
        return goal && goal.currentXp < l.xp
      })
      .map((l) => ({ ...l, done: reached(l.skill, l.xp) }))
      .sort((a, b) => b.level - a.level)
    return { slug, name: getQuest(slug)?.name || slug, levels, done: levels.filter((l) => l.done).length }
  }),
)
const skills = computed(() =>
  props.picks.skills
    .map((skill) => goalFor(props.goals, skill))
    .filter(Boolean)
    .map((g) => ({ skill: g.skill, level: levelAtXp(g.targetXp, true), done: reached(g.skill, g.targetXp) })),
)
// Only what is still on the item list: one taken off since is not part of the plan any more. (A got item stays, ticked.)
const items = computed(() =>
  props.picks.items
    .map((id) => {
      const item = itemGoalById(id)
      const goal = itemGoals.value.find((g) => g.id === id)
      return goal && item ? { id, item, got: !!goal.got, name: (item.label || item.name).replace(' (uncharged)', ''), source: `${item.source}${item.rate ? ` · ${rateText(item.rate, item.approx)}` : ''}` } : null
    })
    .filter(Boolean),
)
</script>
