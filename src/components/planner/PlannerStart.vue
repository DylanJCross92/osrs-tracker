<template>
  <section class="ps pf" aria-label="Start a plan">
    <div v-if="$slots.saved" class="ps-saved"><slot name="saved" /></div>

    <!-- One search for every kind of goal, and the four kinds under it. Choosing one opens its list right here, below the same search and buttons,
         and choosing it again closes it, so there is no other page to find a way back from. -->
    <div id="ps-start" class="pf-find">
      <label class="pf-search">
        <span class="sr-only">Search a skill, quest, item or personalized plan, type a goal such as 93 ranged, or ask for suggestions such as AFK training</span>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input v-model="query" type="search" autocomplete="off" :placeholder="placeholder" @keydown.esc="query = ''" @keydown.enter.prevent="enter" />
      </label>
      <!-- Lines that work in the box: a small note under the search while it is pointed at or typed in (the page stays as it is) -->
      <ul v-if="home" class="search-suggest pf-try" aria-label="Searches to try" @mousedown.prevent>
        <template v-if="recentLines.length">
          <li class="suggest-head">Recent</li>
          <li v-for="line in recentLines" :key="line" class="pf-sg pf-sg-recent">
            <button type="button" class="pf-sg-row" @click="query = line">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              <span>{{ line }}</span>
            </button>
            <button type="button" class="suggest-del" :aria-label="`Remove ${line} from recent searches`" title="Remove" @click.stop.prevent="forgetSearch(line)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </li>
        </template>
        <li class="suggest-head">Try</li>
        <li v-for="line in tryLines" :key="line" class="pf-sg pf-sg-try">
          <button type="button" class="pf-sg-row" @click="query = line">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>
            <span>{{ line }}</span>
          </button>
        </li>
      </ul>
      <div class="pf-choices" role="group" aria-label="What to plan">
        <button v-for="c in CHOICES" :key="c.key" type="button" class="pf-choice" :class="[`is-${c.key}`, { on: type === c.key }]" :aria-pressed="type === c.key" @click="choose(c.key)">
          <PlanKindIcon :kind="c.icon" :size="18" />
          <span>{{ c.label }}</span>
          <span v-if="type === c.key" class="pf-x" aria-hidden="true">✕</span>
        </button>
      </div>
    </div>

    <section v-if="nextSteps.length" class="pf-next" aria-labelledby="pf-next-h">
      <h2 id="pf-next-h">Good next steps{{ hasPlayer ? ' for you' : '' }}</h2>
      <ul class="pf-list">
        <li v-for="r in nextSteps" :key="r.key" class="pf-step" :class="`is-${r.kind}`">
          <span class="pf-pic" aria-hidden="true">
            <PlanKindIcon v-if="r.kind === 'ready'" kind="plan" :size="24" />
            <ItemPicture v-else-if="r.item" :icon="r.item.icon || ''" :name="r.item.name" :size="28" width="28" height="28" loading="lazy" />
            <img v-else-if="r.image" :src="r.image" alt="" width="28" height="28" loading="lazy" />
            <QuestScrollIcon v-else :size="24" />
          </span>
          <span class="pf-main">
            <button v-if="r.kind === 'ready'" type="button" class="pf-name pf-open" aria-haspopup="dialog" :title="`Open ${r.title} without saving it`" @click="$emit('open', r.plan)">{{ r.title }}</button>
            <b v-else class="pf-name">{{ r.title }}</b>
            <small>{{ r.line }}</small>
          </span>
          <button v-if="r.kind === 'ready'" type="button" class="pf-go" :aria-label="`Use ${r.title}`" @click="$emit('use', r.plan)"><span aria-hidden="true">→</span></button>
          <button v-else type="button" class="pf-go" :class="{ on: r.added }" :aria-pressed="r.added" :aria-label="`${r.added ? 'Remove' : 'Add'} ${r.label}`" @click="toggle(r)">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="r.added ? 'm5 12 5 5L19 7' : 'M12 5v14M5 12h14'" /></svg>
          </button>
        </li>
      </ul>
    </section>

    <!-- Quests can be narrowed to finished or not, by how hard and how long the Wiki says they are, and to free or members -->
    <div v-if="type === 'quests' && !intent" class="pf-filters">
      <SiteSelect v-model="status" :options="STATUSES" aria-label="Completed or not" align="left" />
      <SiteSelect v-model="difficulty" :options="DIFFICULTIES" aria-label="How hard" align="left" />
      <SiteSelect v-model="length" :options="LENGTHS" aria-label="How long" align="left" />
      <SiteSelect v-if="members" v-model="access" :options="ACCESS" aria-label="Free or members" align="left" />
    </div>

    <!-- Items can be narrowed to where they drop, and put in order of how hard they are to get -->
    <div v-if="type === 'items' && !intent" class="pf-filters">
      <SiteSelect v-model="group" :options="GROUP_OPTIONS" aria-label="Where it drops" align="left" />
      <SiteSelect v-model="sort" :options="SORTS" aria-label="Sort by difficulty" align="left" />
    </div>

    <!-- More than one goal, a time, money, a way to train or a setting: what was understood, and what it will do -->
    <p v-if="command?.problem && !command.choices" class="pf-none pf-cmd-problem" role="status">{{ command.problem }}</p>
    <!-- Every method that fits the words typed: a row each, with what it pays and costs, to choose from -->
    <section v-if="choiceRows.length" class="pf-group pf-picks is-skills" aria-labelledby="pf-picks-h">
      <header class="pf-group-head">
        <h3 id="pf-picks-h"><PlanKindIcon kind="skills" />Pick a method</h3>
        <small class="pf-picks-count">{{ choiceRows.length }} fit</small>
      </header>
      <ul class="pf-list">
        <li v-for="r in choiceRows" :key="r.id" class="pf-row pf-goal can-open is-skill">
          <span class="pf-pic" aria-hidden="true"><ItemPicture v-if="r.item" :icon="r.item.icon || ''" :name="r.item.name" :size="40" width="40" height="40" /><img v-else :src="r.image" alt="" width="40" height="40" /></span>
          <span class="pf-main">
            <button type="button" class="pf-name pf-open pf-pick" @click="query = r.say">{{ r.name }}</button>
            <small>{{ r.sub }}</small>
          </span>
          <span class="pf-fig">
            {{ r.xp }}
            <small :class="r.tone">{{ r.gp }}</small>
          </span>
        </li>
      </ul>
    </section>
    <section v-if="commandOk" class="pf-group pf-cmd is-plan" aria-labelledby="pf-cmd-h">
      <header class="pf-group-head">
        <h3 id="pf-cmd-h"><PlanKindIcon kind="plan" />Here's what I'll do</h3>
        <div class="pf-typed-act">
          <button v-if="moneyAim" type="button" class="btn" :class="hasPlan ? 'btn-ghost' : 'btn-primary'" @click="makeMoneyPlan">Make my money plan <span class="pf-arrow" aria-hidden="true">→</span></button>
          <button v-if="hasPlan" type="button" class="btn btn-primary" @click="makeFromCommand">Make my plan <span class="pf-arrow" aria-hidden="true">→</span></button>
          <button v-else-if="commandOk.items.length || commandOk.account || commandOk.hours != null" type="button" class="btn btn-primary" @click="makeFromCommand">{{ commandOk.items.length ? 'Add to my goals' : 'Apply' }}</button>
        </div>
      </header>
      <p class="pf-cmd-read">Reading this as <template v-for="(p, i) in commandOk.phrases" :key="i"><b>{{ p }}</b><template v-if="i < commandOk.phrases.length - 1"> · </template></template></p>
      <ul v-if="commandOk.hours != null || accountNote || derivedNotes.length || verdict || commandOk.money || moneyItem" class="pf-cmd-list">
        <li v-if="commandOk.hours != null">Plan for {{ commandOk.hours }} h a day<small v-if="commandOk.hours !== hoursPerDay"> (it is {{ hoursPerDay }} h now)</small></li>
        <li v-if="accountNote">Plan this as {{ accountNote }}</li>
        <li v-for="n in derivedNotes" :key="n">{{ n }}</li>
        <li v-if="verdict" :class="verdict.fits ? 'is-fit' : 'is-short'">
          {{ verdict.text }}
          <button v-if="verdict.need && commandOk.hours == null" type="button" class="btn-text" @click="useNeededHours">Use {{ verdict.need }} h a day</button>
        </li>
        <li v-if="commandOk.money">A money plan for the best-paying training until it has earned about {{ goalText(commandOk.money) }} gp.</li>
        <li v-else-if="moneyItem">{{ priceText }}<template v-if="moneyAim"> A money plan would earn that.</template></li>
      </ul>
      <p v-if="cmdNote" class="pf-note" role="status">{{ cmdNote }}</p>
      <p v-if="moneyAim && !hasPlayer" class="pf-note">A money plan is made from your levels, so add your RuneScape name first.</p>
    </section>

    <!-- A goal typed into the box ("93 ranged"): what it takes, and a plan from it -->
    <section v-if="typed" class="pf-group pf-typed is-skills" aria-labelledby="pf-typed-h">
      <header class="pf-group-head">
        <h3 id="pf-typed-h"><PlanKindIcon kind="skills" />{{ typed.rows.length > 1 ? 'Your goals' : 'Your goal' }}</h3>
        <!-- With several goals the buttons act on all of them, so they head the list; one goal has them in its row. -->
        <div v-if="typed.rows.length > 1 && typed.ready.length && !typed.viaCommand" class="pf-typed-act">
          <small v-if="typed.ready.length > 1 && typed.hours">{{ formatHours(typed.hours) }} in all</small>
          <button type="button" class="btn btn-ghost" :aria-pressed="typed.added" @click="toggleTyped">{{ typed.added ? 'Added' : 'Add to your plan' }}</button>
          <button type="button" class="btn btn-primary" @click="makeTyped">Make my plan <span class="pf-arrow" aria-hidden="true">→</span></button>
        </div>
      </header>
      <ul v-if="typed.rows.length" class="pf-list">
        <li v-for="r in typed.rows" :key="r.key" class="pf-row pf-goal is-skill" :class="{ 'can-open': !r.disabled && !typed.viaCommand }">
          <span class="pf-pic" aria-hidden="true"><ItemPicture v-if="r.item" :icon="r.item.icon || ''" :name="r.item.name" :size="40" width="40" height="40" /><img v-else :src="r.image" alt="" width="40" height="40" /></span>
          <span class="pf-main">
            <!-- Under "Here's what I'll do" the goal is only what was understood: the button above is the one way to go on -->
            <b v-if="r.disabled || typed.viaCommand" class="pf-name">{{ r.title }}</b>
            <button v-else type="button" class="pf-name pf-open" :aria-label="`Make my plan for ${r.title}`" @click="makeTyped">{{ r.title }}</button>
            <small>{{ r.sub }}</small>
          </span>
          <span class="pf-fig">
            {{ r.figure }}
            <small v-if="r.cost" :class="{ profit: r.profit }">{{ r.cost }}</small>
          </span>
          <div v-if="typed.rows.length === 1 && !r.disabled && !typed.viaCommand" class="pf-typed-act">
            <button type="button" class="btn btn-ghost" :aria-pressed="typed.added" :aria-label="typed.added ? 'Remove from your plan' : 'Add to your plan'" @click="toggleTyped">{{ typed.added ? 'Added' : 'Add' }}</button>
            <button type="button" class="btn btn-primary" @click="makeTyped">Make my plan <span class="pf-arrow" aria-hidden="true">→</span></button>
          </div>
        </li>
      </ul>
      <p v-else class="pf-none">Every skill is already at {{ typed.base }}.</p>
    </section>

    <!-- Quests that pay XP into the skill being aimed at, or open a way to train it -->
    <section v-if="helpQuests.length" class="pf-group pf-help is-quests" aria-labelledby="pf-help-h">
      <header class="pf-group-head">
        <h3 id="pf-help-h"><PlanKindIcon kind="quests" />Quests that help</h3>
      </header>
      <ul class="pf-list">
        <li v-for="r in helpQuests" :key="r.key" class="pf-row pf-helps is-quest">
          <span class="pf-pic" aria-hidden="true"><QuestScrollIcon :size="24" /></span>
          <span class="pf-main">
            <b class="pf-name">{{ r.title }}</b>
            <small>{{ r.sub }}</small>
          </span>
          <span class="pf-fig">{{ r.figure }}<small v-if="r.cost" :class="r.tone">{{ r.cost }}</small></span>
          <button type="button" class="btn pf-add" :class="r.added ? 'btn-primary' : 'btn-ghost'" :aria-pressed="r.added" :aria-label="`${r.added ? 'Remove' : 'Add'} ${r.title}`" @click="tray.toggleQuest(r.id)">{{ r.added ? 'Added' : 'Add' }}</button>
        </li>
      </ul>
      <!-- The goal and every quest listed for it, in one press -->
      <div class="pf-all">
        <button type="button" class="btn" :class="allAdded ? 'btn-primary' : 'btn-ghost'" :aria-pressed="allAdded" @click="toggleAll">{{ allAdded ? 'All added to your plan' : 'Add all to my plan' }}</button>
      </div>
    </section>

    <!-- A kind's own list leads with its recommended goals; a search from the start shows a few of every kind -->
    <section v-for="g in found" :key="g.id" class="pf-group" :class="`is-${g.key}`">
      <header v-if="g.label" class="pf-group-head" :class="{ 'is-rec': g.icon === 'ready' }">
        <h3><PlanKindIcon :kind="g.icon" />{{ g.label }}</h3>
        <small v-if="g.note" class="pf-note">{{ g.note }}</small>
        <button v-if="g.see" type="button" class="pf-see" :aria-label="`See all ${g.label.toLowerCase()}`" @click="pickType(g.tab)">See all<template v-if="words.length"> {{ g.total }}</template> <span aria-hidden="true">→</span></button>
      </header>
      <ul class="pf-list">
        <li v-for="r in g.rows" :key="r.key" class="pf-row" :class="[`is-${r.kind}`, { 'is-rec': r.rec, 'is-item-row': r.item }]" @click="openRow($event, r)">
          <span class="pf-pic" :aria-hidden="r.item ? undefined : 'true'">
            <PlanKindIcon v-if="r.kind === 'ready'" :kind="r.rec ? 'ready' : 'plan'" :size="24" />
            <ItemWiki v-else-if="r.item" :item="r.item" picture><button type="button" class="iw-go" tabindex="-1" aria-hidden="true" @click="openItem(r.item)"><ItemPicture :icon="r.item.icon || ''" :name="r.item.name" :size="40" width="40" height="40" loading="lazy" /></button></ItemWiki>
            <img v-else-if="r.image" :src="r.image" alt="" width="40" height="40" loading="lazy" />
            <QuestScrollIcon v-else :size="24" />
            <span v-if="r.rec && r.kind !== 'ready'" class="pf-spark"><PlanKindIcon kind="ready" :size="12" /></span>
          </span>
          <span class="pf-main">
            <button v-if="r.kind === 'ready'" type="button" class="pf-name pf-open" aria-haspopup="dialog" :title="`Open ${r.title} without saving it`" @click="$emit('open', r.plan)">{{ r.title }}</button>
            <b v-else-if="r.item" class="pf-name"><ItemWiki :item="r.item"><button type="button" class="iw-go" :aria-label="`${r.title}: odds and details`" @click="openItem(r.item)">{{ r.title }}</button></ItemWiki></b>
            <b v-else class="pf-name">{{ r.title }}</b>
            <small>{{ r.sub }}</small>
            <small v-if="r.why" class="pf-why">{{ r.why }}</small>
            <small v-if="r.needs" class="pf-needs">{{ r.needs }}</small>
            <button v-if="r.train?.length" type="button" class="pf-train" :aria-pressed="r.training" @click="toggleTraining(r.train)">{{ r.training ? '✓ Training added' : `+ Add ${trainText(r.train)} training` }}</button>
          </span>
          <span class="pf-fig">
            <ItemDifficulty v-if="r.item" :item="r.item" />
            <template v-else>{{ r.figure }}</template>
            <small v-if="r.cost" :class="{ profit: r.profit }">{{ r.cost }}</small>
          </span>
          <button v-if="r.kind === 'ready'" type="button" class="btn btn-ghost pf-add" :aria-label="`Use ${r.title}`" @click="$emit('use', r.plan)">Use plan</button>
          <RouterLink v-else-if="r.chasing" class="pf-chasing" :to="{ name: 'planner', hash: '#items' }">In goals</RouterLink>
          <button v-else type="button" class="btn pf-add" :class="[r.added ? 'btn-primary' : 'btn-ghost', { 'is-state': r.state }]" :disabled="r.disabled" :aria-pressed="r.added" :aria-label="r.state ? `${r.title}: ${r.state.toLowerCase()}` : `${r.added ? 'Remove' : 'Add'} ${r.title}`" @click="toggle(r)">{{ r.state || (r.added ? 'Added' : 'Add') }}</button>
        </li>
      </ul>
    </section>
    <p v-if="status === 'done' && !doneQuests.size" class="pf-none">No quests are marked complete yet. Tick them off in <RouterLink :to="{ name: 'quests' }">Quests &amp; diaries</RouterLink>.</p>
    <p v-else-if="!home && !found.length && !readyQuests.length && !typed && !commandOk && !command?.choices" class="pf-none">Nothing matches{{ words.length ? ` "${query.trim()}"` : '' }}.<template v-if="mean"> Did you mean <button type="button" class="btn-text pf-mean" @click="query = mean">{{ mean }}</button>?</template><template v-if="filtered"> <button type="button" class="btn-text" @click="clearFilters">Clear the filters</button></template></p>
    <!-- Long lists carry on as they are scrolled -->
    <div v-if="hidden && canObserve" ref="sentinel" class="pf-sentinel" aria-hidden="true" />
    <p v-else-if="hidden" class="pf-more"><button type="button" class="btn-text" @click="loadMore">Show {{ Math.min(hidden, PAGE) }} more</button></p>
    <!-- Quests with nothing left to train wait here, closed, under the ones there is something to plan for -->
    <!-- (only once the list above is all there, so it does not jump down as more rows come in) -->
    <section v-if="readyQuests.length && (!hidden || !canObserve)" class="pf-group pf-ready is-quests">
      <h3>
        <button type="button" class="pf-fold" :aria-expanded="readyShown" aria-controls="pf-ready-list" @click="readyOpen = !readyShown">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
          {{ hasPlayer ? 'You have the levels' : 'No levels needed' }} ({{ readyQuests.length }})
        </button>
      </h3>
      <ul v-if="readyShown" id="pf-ready-list" class="pf-list">
        <li v-for="r in readyRows" :key="r.key" class="pf-row pf-met is-quest">
          <span class="pf-pic" aria-hidden="true"><QuestScrollIcon :size="24" /></span>
          <span class="pf-main">
            <b class="pf-name">{{ r.title }}</b>
            <small>{{ r.sub }}</small>
          </span>
          <span class="pf-fig">{{ r.figure }}</span>
        </li>
      </ul>
    </section>
    <ItemGoalSuggest v-if="type === 'items'" />

    <!-- The one thing picking skills and quests needs: the way to make them into a plan. It stays in reach at the foot of the screen. -->
    <div v-if="picked.length" class="pf-make" aria-live="polite">
      <button type="button" class="btn btn-primary" :title="picked.join(', ')" @click="build">Make my plan ({{ picked.length }}) <span class="pf-arrow" aria-hidden="true">→</span></button>
    </div>

    <!-- What kind of account the plans are for: one quiet line until it is wanted, so the form never stands in front of a list -->
    <template v-if="!seen">
      <AccountSetup v-if="setupOpen" :account="account" :skills="skills" :player-label="playerLabel" @change="(patch) => $emit('account', patch)" @done="markSeen" />
      <p v-else class="pf-account">Ironman, free-to-play or a special build? <button type="button" class="btn-text" @click="setupOpen = true">Set up your account</button></p>
    </template>

    <div class="pf-smart">
      <SmartPlanner :skills="skills" :has-player="hasPlayer" :player-label="playerLabel" @start="(profile) => $emit('smart', profile)" @ready-made="showPlans(true)" @items="pickType('items')" @open-change="(open) => $emit('smart-open', open)">
        <template #name-box><slot name="name-box" /></template>
      </SmartPlanner>
    </div>

    <TrackerLink v-if="type === 'quests'" class="ps-tracker" place="start" />
  </section>
</template>

<script setup>
import '@/assets/css/planner-find.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AccountSetup from '@/components/planner/AccountSetup.vue'
import PlanKindIcon from '@/components/planner/PlanKindIcon.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'
import SiteSelect from '@/components/SiteSelect.vue'
import SmartPlanner from '@/components/planner/SmartPlanner.vue'
import TrackerLink from '@/components/planner/TrackerLink.vue'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import ItemGoalSuggest from '@/components/itemgoals/ItemGoalSuggest.vue'
import { buildOf } from '@/data/builds'
import { ITEM_GOALS, ITEM_GROUPS, itemGoalById } from '@/data/itemGoals'
import { QUEST_LIST, QUEST_TYPES } from '@/data/questList'
import { QUEST_CAPE, getQuest, questChain } from '@/data/quests'
import { questWorth, rankByWorth } from '@/utils/questWorth'
import { getMethod } from '@/data/trainingMethods'
import { methodIconSrc } from '@/data/methodIcons'
import { rateRange } from '@/utils/methodRates'
import { completedQuestSlugs } from '@/utils/questCounts'
import { useAccountSetupSeen } from '@/composables/useAccountSetupSeen'
import { useRouter } from 'vue-router'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { useItemGoals } from '@/composables/useItemGoals'
import { useMoreOnScroll } from '@/composables/useMoreOnScroll'
import { usePlanTray } from '@/composables/usePlanTray'
import { usePlayerActivities } from '@/composables/usePlayerActivities'
import { useRequirements } from '@/composables/useRequirements'
import { applyRules, lockReason, lockedSkills } from '@/utils/builds'
import ItemPicture from '@/components/ItemPicture.vue'
import { difficultyRank, killsFor, rateText } from '@/utils/itemGoals'
import { freeMethodIds } from '@/utils/membership'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { formatDays, formatGp, formatHours, formatNum, levelAtXp, xpAtLevel } from '@/utils/planner'
import { summarizePlan } from '@/utils/plannerTools'
import { featuredPlans, recommendedPlans } from '@/utils/recommendedPlans'
import { goalsForLevels, questRequirements } from '@/utils/requirementPlan'
import { track } from '@/utils/analytics'
import { parseTypedGoals, skillNamed } from '@/utils/typedGoals'
import { accountText, commandPlans, parseCommand } from '@/utils/searchCommands'
import { EXAMPLES, didYouMean } from '@/utils/searchSuggest'
import { forgetLine, readRecentLines, rememberLine } from '@/utils/recentPlans'
import { goalText } from '@/utils/smartProfile'
import { midOf, usePrices } from '@/utils/priceBook'
import { itemNeeds, needsText } from '@/utils/itemNeeds'
import { DEFAULT_PROFILE } from '@/utils/smartProfile'
import { itemGoalTo } from '@/utils/itemWiki'
import { questsForLevel } from '@/utils/skillQuests'
import { searchIntent } from '@/utils/searchIntent'
import { trainingLabel, trainingPicks } from '@/utils/trainingPicks'

const props = defineProps({
  // The player's hiscores skills ({ Mining: { xp, level } }), or null with no player.
  skills: { type: Object, default: null },
  hasPlayer: { type: Boolean, default: false },
  playerLabel: { type: String, default: '' },
  hoursPerDay: { type: Number, default: 2 },
  globalStrategy: { type: String, default: 'auto-fast' },
  gpValue: { type: Number, default: 2_000_000 },
  // What kind of account the plans are for (the loaded player's own settings): { members, iron, ironKind, build }.
  account: { type: Object, default: () => ({ members: true, iron: false, ironKind: 'standard', world: 'normal', build: 'main' }) },
  // What a skill's next milestone takes: (skill, { level } | { xp }?) => { level, cap, target, xp, hours, netGp }, or null for a skill that is locked.
  estimate: { type: Function, default: null },
  // The kind of goal to start on, from the address (/planner/new?type=items).
  initialType: { type: String, default: '' },
  // What to start the search with (/planner/new?q=70+attack).
  initialQuery: { type: String, default: '' },
  // Kept by the page while this is away: { type, query } as they were left.
  memory: { type: Object, default: null },
})
const emit = defineEmits(['use', 'open', 'build', 'smart', 'smart-open', 'account', 'hours'])

// The four ways to start. None chosen ('') shows the few suggestions instead of a list.
const CHOICES = [
  { key: 'skills', icon: 'skills', label: 'Level a skill', find: 'Search skills' },
  { key: 'quests', icon: 'quests', label: 'Finish a quest', find: 'Search quests' },
  { key: 'items', icon: 'items', label: 'Get an item', find: 'Search items' },
  { key: 'plans', icon: 'plan', label: 'Personalized Plans', find: 'Search personalized plans' },
]
const GROUP_OPTIONS = [{ value: '', label: 'Everywhere' }, ...ITEM_GROUPS.map((g) => ({ value: g, label: g }))]
const SORTS = [
  { value: '', label: 'Recommended first' },
  { value: 'easy', label: 'Easiest first' },
  { value: 'hard', label: 'Hardest first' },
]
// The Wiki's own words for quests, with the lengths put together into three.
const DIFFICULTIES = [
  { value: '', label: 'Any difficulty' },
  { value: 'Novice', label: 'Easy (Novice)' },
  ...['Intermediate', 'Experienced', 'Master', 'Grandmaster'].map((d) => ({ value: d, label: d })),
]
const LENGTHS = [
  { value: '', label: 'Any length' },
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'long', label: 'Long' },
]
const LENGTH_CLASS = { 'Very Short': 'short', Short: 'short', Medium: 'medium', Long: 'long', 'Very Long': 'long' }
const ACCESS = [
  { value: '', label: 'Free and members' },
  { value: 'F', label: 'Free-to-play' },
  { value: 'M', label: 'Members' },
  { value: 'MQ', label: 'Miniquests' },
]
// Finished means ticked off in the quest tracker.
const STATUSES = [
  { value: '', label: 'Not completed' },
  { value: 'done', label: 'Completed' },
  { value: 'all', label: 'All quests' },
]
const PAGE = 10
const typeFrom = (key) => (CHOICES.some((c) => c.key === key) ? key : '')
const type = ref(typeFrom(props.initialType || props.memory?.type))
const query = ref(props.initialQuery || props.memory?.query || '')
onBeforeUnmount(() => props.memory && Object.assign(props.memory, { type: type.value, query: query.value }))
const group = ref('')
const sort = ref('')
const difficulty = ref('')
const length = ref('')
const access = ref('')
const status = ref('')
// The closed section of quests there is nothing to train for (null until it is pressed: then a search opens it).
const readyOpen = ref(null)
const shown = ref(PAGE)
const loadMore = () => (shown.value += PAGE)
const { sentinel, canObserve } = useMoreOnScroll(loadMore, shown)
const setupOpen = ref(false)
const words = computed(() => query.value.toLowerCase().split(/\s+/).filter(Boolean))
const matches = (text) => words.value.every((w) => text.toLowerCase().includes(w))
function pickType(key) {
  type.value = key
  clearFilters()
  shown.value = PAGE
}
function clearFilters() {
  group.value = ''
  sort.value = ''
  difficulty.value = ''
  length.value = ''
  access.value = ''
  status.value = ''
  readyOpen.value = null
}
// Pressing the open one closes it.
const choose = (key) => pickType(type.value === key ? '' : key)
const placeholder = computed(() => CHOICES.find((c) => c.key === type.value)?.find || 'Search, or try “AFK training”')
watch([query, group, sort, difficulty, length, access, status], () => (shown.value = PAGE))
watch(
  () => props.initialQuery,
  (text) => text && (query.value = text),
)
watch(
  () => props.initialType,
  (key) => key && pickType(typeFrom(key)),
)

// Nothing chosen and nothing searched: the suggestions.
const home = computed(() => !type.value && !words.value.length)
// The links that point at recommended plans show all of them and scroll there.
async function showPlans(scroll = false) {
  pickType('plans')
  query.value = ''
  if (!scroll) return
  await nextTick()
  document.getElementById('ps-start')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
// The open kind is read by the page when it leaves for a plan, so Back returns to the same list.
defineExpose({ showPlans, type })

const { seen, markSeen } = useAccountSetupSeen()
const tray = usePlanTray()
const { goals: itemGoals, has: chasingItem, add: addItemGoal, remove: removeItemGoal } = useItemGoals()
const { activities } = usePlayerActivities()
const { confirmations } = useRequirements()

// Skills the chosen build never trains are shown but cannot be picked.
const locked = computed(() => new Set(lockedSkills(props.account)))
const lockText = (s) => (lockReason(props.account, s) === 'members' ? `${s} is members-only` : `${s} is locked for a ${buildOf(props.account.build).short.toLowerCase()}`)
// --- each kind of goal as rows ---
const gpText = (netGp) => (netGp == null ? '' : netGp === 0 ? 'no cost' : `${netGp > 0 ? 'profit' : 'costs'} ${formatGp(Math.abs(netGp)).replace(/^\+/, '')}`)
// A skill says what its next milestone still takes: levels and XP, then hours and days at the chosen pace, then the gold.
function skillRow(s) {
  const added = tray.skills.value.includes(s)
  const row = { key: `skill-${s}`, kind: 'skill', id: s, title: s, image: skillIconSrc(s), added, sub: 'Skill', figure: '', disabled: false }
  if (locked.value.has(s)) return { ...row, sub: lockText(s), disabled: true }
  const e = props.estimate?.(s)
  if (!e) return row
  if (e.target == null) return { ...row, sub: e.cap < 99 ? `Level ${e.level}, your build's limit` : 'Level 99 reached', figure: 'Done', disabled: !added }
  // Days only say something once it is more than one day's play; for less, the time beside the row is the answer.
  const days = props.hoursPerDay && e.hours > props.hoursPerDay ? ` · ${formatDays(Math.ceil(e.hours / props.hoursPerDay))} at ${props.hoursPerDay} h/day` : ''
  return {
    ...row,
    sub: `Level ${e.level} → ${e.target} · ${formatNum(e.xp)} XP${days}`,
    figure: e.hours ? formatHours(e.hours) : 'No rate yet',
    cost: e.hours ? gpText(e.netGp) : '',
    profit: e.netGp > 0,
  }
}

// Quests the Wiki data covers (only the free ones on a free-to-play account), with every quest at once as the cape.
const members = computed(() => props.account.members !== false)
const CAPE = { name: 'Quest cape', type: 'C', slug: QUEST_CAPE }
const questPool = computed(() => [...(members.value ? [CAPE] : []), ...QUEST_LIST.filter((q) => getQuest(q.slug) && (members.value || q.type === 'F'))])
const POPULAR_QUESTS = ['Quest cape', 'Dragon Slayer II', 'Song of the Elves', 'Monkey Madness II', 'Recipe for Disaster', 'Desert Treasure II - The Fallen Empire', 'Dragon Slayer I']
const questsInOrder = computed(() => {
  const popular = POPULAR_QUESTS.map((n) => questPool.value.find((q) => q.name === n)).filter(Boolean)
  return [...popular, ...questPool.value.filter((q) => !popular.includes(q))]
})
// Quests ticked off in the quest tracker are left out of the lists, so what is left is what there is to do.
const doneQuests = computed(() => completedQuestSlugs(confirmations.value))
const xp = computed(() => (props.skills ? Object.fromEntries(Object.entries(props.skills).map(([k, v]) => [k, v.xp])) : null))
// The levels a quest still asks for is only worked out for the rows on show (a picked quest also lists them).
function questRow(q) {
  const req = questRequirements(q.slug, confirmations.value)
  const levels = goalsForLevels(req.skills, xp.value)
  const added = tray.quests.value.includes(q.slug)
  const done = doneQuests.value.has(q.slug)
  // With no levels left there is nothing to plan: the button says why instead of being a greyed out "Add".
  const state = added ? '' : done ? 'Completed' : levels.length ? '' : 'Ready'
  return {
    key: `quest-${q.slug}`,
    kind: 'quest',
    id: q.slug,
    title: q.name,
    sub: q.type === 'C' ? 'Every quest' : [QUEST_TYPES[q.type], getQuest(q.slug).difficulty, getQuest(q.slug).length].filter(Boolean).join(' · '),
    needs: added && levels.length ? `Still to train: ${levels.map((g) => g.skill).join(', ')}` : '',
    figure: done ? '' : levels.length ? `${levels.length} skill${levels.length === 1 ? '' : 's'} to train` : 'No levels needed',
    added,
    state,
    disabled: !!state,
  }
}

const itemName = (i) => (i.label || i.name).replace(' (uncharged)', '')
const itemRow = (i) => ({
  key: `item-${i.id}`,
  kind: 'item',
  id: i.id,
  item: i,
  ...itemTraining(i),
  title: itemName(i),
  sub: `${i.source}${i.rate ? ` · ${rateText(i.rate, i.approx)}` : ''}`,
  added: tray.items.value.includes(i.id),
  chasing: chasingItem(i.id) && !tray.items.value.includes(i.id),
})

const rules = computed(() => ({ members: props.account.members, build: props.account.build, iron: props.account.iron, ironKind: props.account.ironKind, world: props.account.world }))
const readyPlans = computed(() => {
  const all = recommendedPlans(props.skills, props.account)
  const first = featuredPlans(all)
  return [...first, ...all.filter((p) => !first.includes(p))]
})
function readyRow(plan) {
  const s = summarizePlan({ goals: applyRules(plan.goals, rules.value, null, freeMethodIds), globalStrategy: props.globalStrategy, gpValue: props.gpValue, hoursPerDay: props.hoursPerDay })
  const gp = s.netGp != null ? ` · ${gpText(s.netGp)}` : ''
  return {
    key: `ready-${plan.id}`,
    kind: 'ready',
    id: plan.id,
    plan,
    title: plan.title,
    sub: `${plan.skillCount} skill${plan.skillCount === 1 ? '' : 's'}${s.days != null ? ` · ${formatDays(s.days)} at ${props.hoursPerDay} h/day` : ''}${gp}`,
    figure: formatHours(s.totalHours),
    days: s.days,
  }
}

const questFiltered = computed(() => !!(difficulty.value || length.value || access.value || status.value))
function questFits(q) {
  if (!difficulty.value && !length.value && !access.value) return true
  const data = getQuest(q.slug)
  return (!difficulty.value || data.difficulty === difficulty.value) && (!length.value || LENGTH_CLASS[data.length] === length.value) && (!access.value || q.type === access.value)
}
// Anything narrowing the open list.
const filtered = computed(() => (type.value === 'quests' ? questFiltered.value : type.value === 'items' && !!group.value))

const fitting = computed(() => questsInOrder.value.filter(questFits))
const doneFits = computed(() => fitting.value.filter((q) => doneQuests.value.has(q.slug)))
const listedQuests = computed(() => {
  if (status.value === 'all') return fitting.value
  if (status.value === 'done') return doneFits.value
  // Unfinished only, though a search still finds a finished one, after the rest, so it is not taken to be missing.
  const open = fitting.value.filter((q) => !doneQuests.value.has(q.slug))
  return words.value.length ? [...open, ...doneFits.value] : open
})

// Each kind's candidates, as { title text to search, make() } so only the rows on show are worked out.
const sources = computed(() => ({
  skills: SKILL_NAMES.map((s) => ({ key: `skill-${s}`, text: s, make: () => skillRow(s) })),
  ready: readyPlans.value.map((p) => ({ text: `${p.title} personalized smart recommended ready made plan`, make: () => readyRow(p) })),
  quests: listedQuests.value.map((q) => ({ key: `quest-${q.slug}`, text: `${q.name} quest`, make: () => questRow(q) })),
  items: ITEM_GOALS.filter((i) => !group.value || i.group === group.value).map((i) => ({ key: `item-${i.id}`, text: `${i.name} ${i.source} ${i.group} item`, rank: difficultyRank(i), make: () => itemRow(i) })),
}))
// --- what suits this account: each kind ranked from the player's own levels and kill counts, the first of them recommended ---
const KINDS = [
  { key: 'ready', label: 'Personalized Plans', icon: 'plan' },
  { key: 'skills', label: 'Skills' },
  { key: 'quests', label: 'Quests' },
  { key: 'items', label: 'Items' },
]
// How many are recommended in a kind's own list.
const PICKS = 2
// How many of each kind a search from the start shows before "See all".
const FOUND = 3
// What stands in with no player to go on.
const POPULAR_SKILLS = ['Slayer', 'Herblore', 'Agility', 'Mining', 'Woodcutting', 'Attack', 'Cooking']
const POPULAR_ITEMS = ['twisted-bow', 'bandos-chestplate', 'fire-cape', 'abyssal-whip']

// Each ranking is { id, why (why it is recommended) }.
// Skills: the milestones that are closest.
const skillRanked = computed(() => {
  const open = SKILL_NAMES.filter((s) => !locked.value.has(s))
  if (props.hasPlayer && props.estimate) {
    return open
      .map((s) => ({ id: s, e: props.estimate(s) }))
      .filter((x) => x.e?.target != null && x.e.hours > 0)
      .sort((x, y) => x.e.hours - y.e.hours)
      .map((x, i) => ({ id: x.id, why: i ? 'Your next quickest milestone' : 'Your quickest milestone' }))
  }
  return POPULAR_SKILLS.filter((s) => open.includes(s) && (!props.estimate || props.estimate(s)?.target != null)).map((id) => ({ id }))
})
// Quests: the well known ones that ask for the fewest skills from here (the cape, every quest at once, is not a suggestion).
const questRanked = computed(() => {
  const known = POPULAR_QUESTS.map((n) => questPool.value.find((q) => q.name === n)).filter((q) => q && q.slug !== QUEST_CAPE && !doneQuests.value.has(q.slug))
  const short = known.map((q) => ({ q, n: goalsForLevels(questRequirements(q.slug, confirmations.value).skills, xp.value).length })).filter((x) => x.n)
  if (props.hasPlayer) short.sort((x, y) => x.n - y.n)
  return short.map((x, i) => ({ id: x.q.slug, why: !props.hasPlayer ? '' : i ? 'Also close for you' : 'The closest big quest for you' }))
})
// Items: drops from what the player already kills (but not so far past the drop rate that they will have it), then well known ones.
const itemRanked = computed(() => {
  const free = (i) => !chasingItem(i.id) || tray.items.value.includes(i.id)
  const picks = []
  const sourcesSeen = new Set()
  const done = ITEM_GOALS.filter((i) => i.activity && i.rate && free(i))
    .map((i) => ({ i, kc: killsFor({}, i, activities.value) || 0 }))
    .filter((x) => x.kc > 0 && x.kc <= x.i.rate * 2)
    .sort((x, y) => y.kc / y.i.rate - x.kc / x.i.rate)
  for (const { i, kc } of done) {
    if (sourcesSeen.has(i.source)) continue
    sourcesSeen.add(i.source)
    const said = `You've done ${i.source} ${formatNum(kc)} time${kc === 1 ? '' : 's'}`
    picks.push({ id: i.id, why: said })
  }
  for (const id of POPULAR_ITEMS) {
    const i = itemGoalById(id)
    if (i && free(i) && !picks.some((p) => p.id === id)) picks.push({ id })
  }
  return picks
})

const ranked = { skills: skillRanked, quests: questRanked, items: itemRanked }
const rowFor = (kind, id) => (kind === 'skills' ? skillRow(id) : kind === 'quests' ? questRow(questPool.value.find((q) => q.slug === id)) : itemRow(itemGoalById(id)))
// The first `top` of a kind, as recommendations.
const suggested = (kind, top) => ranked[kind].value.slice(0, top).map((p) => ({ ...rowFor(kind, p.id), rec: true, why: p.why || '' }))
const make = (c) => c.make()
// The first plan is the recommended one, wherever it is listed.
const planRows = (hits) => hits.map((c) => c.make()).map((r) => ({ ...r, rec: r.id === readyPlans.value[0]?.id }))

// --- goals typed into the search box ---
function typedRow({ skill, level, xp: wantXp, method, via, minLevel }) {
  // (no amount, as when a line only names a way to train: the next milestone)
  const target = wantXp ? { xp: wantXp } : level ? { level } : null
  const asked = wantXp ? `${formatNum(wantXp)} XP` : level
  const row = { key: `goal-${skill}`, skill, target, method: method || '', title: target ? `${skill} to ${asked}` : `${skill}, next milestone`, image: skillIconSrc(skill), sub: '', figure: '', hours: 0, disabled: false }
  if (locked.value.has(skill)) return { ...row, sub: lockText(skill), disabled: true }
  // Quests already picked that pay into this skill count towards it.
  const credit = tray.quests.value.filter((slug) => getQuest(slug)?.rewards[skill])
  const e = props.estimate?.(skill, target && credit.length ? { ...target, quests: credit } : target || undefined, method || undefined)
  if (!e) return row
  if (e.target == null) {
    const stopped = e.cap < 99 && e.level >= e.cap
    return { ...row, sub: stopped ? `Level ${e.cap} is your build's limit` : `You're already there, at level ${e.level}`, figure: 'Done', disabled: true, done: true }
  }
  const short = wantXp ? e.cap < 99 && xpAtLevel(e.cap) < wantXp : level ? e.target < level : false
  const days = hoursEach.value && e.hours > hoursEach.value ? ` · ${formatDays(Math.ceil(e.hours / hoursEach.value))} at ${hoursEach.value} h/day` : ''
  return {
    ...row,
    title: short ? `${skill} to ${e.target}` : target ? row.title : `${skill} to ${e.target}`,
    sub: `Level ${e.level} → ${e.target} · ${formatNum(e.xp)} XP${days}${short ? " · your build's limit" : ''}${credit.length ? ` · counts ${credit.length === 1 ? '1 quest' : `${credit.length} quests`}` : ''}${via ? ` · ${via}${minLevel > e.level ? ` from level ${minLevel}` : ''}` : ''}`,
    figure: e.hours ? formatHours(e.hours) : 'No rate yet',
    cost: e.hours ? gpText(e.netGp) : '',
    profit: e.netGp > 0,
    hours: e.hours || 0,
  }
}
const sameTarget = (a, b) => !!a && !!b && a.level === b.level && a.xp === b.xp
const levelsNow = computed(() => (props.skills ? Object.fromEntries(Object.entries(props.skills).map(([k, v]) => [k, v.level])) : null))
// A line that is only skill goals keeps its own buttons. Anything else (several kinds of goal, a time, a way to train) is a command, with buttons of its own.
const typedAsk = computed(() => parseTypedGoals(query.value))
// The methods a loose line fits, as rows: the same picture, level, effort, xp an hour and gp an hour the method list shows (the prices are live).
const choiceRows = computed(() =>
  (command.value?.choices || [])
    .map((c) => ({ c, m: getMethod(c.id) }))
    .filter((x) => x.m)
    .sort((a, b) => a.m.minLevel - b.m.minLevel || a.c.name.localeCompare(b.c.name))
    .map(({ c, m }) => {
      const gp = m.gpPerHour
      return {
        id: c.id,
        say: c.say,
        name: c.name,
        image: methodIconSrc(m) || skillIconSrc(m.skill),
        sub: `Level ${m.minLevel}${m.maxLevel != null ? `-${m.maxLevel}` : '+'} · ${m.intensity} effort`,
        xp: `${rateRange(m).text} xp/h`,
        gp: gp == null ? 'No GP data' : `${formatGp(gp).replace(' gp', '')} gp/h`,
        tone: gp > 0 ? 'profit' : gp < 0 ? 'pf-slower' : '',
      }
    }),
)
const command = computed(() => {
  if (typedAsk.value || searchIntent(query.value)) return null
  return parseCommand(query.value, { levels: levelsNow.value, locked: locked.value })
})
const commandOk = computed(() => (command.value && !command.value.problem ? command.value : null))
// The hours a day the rows work in: the ones typed, else the plan's own.
const hoursEach = computed(() => commandOk.value?.hours ?? props.hoursPerDay)
const typed = computed(() => {
  const c = commandOk.value
  const asked = typedAsk.value ?? (c && (c.goals.length || c.base) ? { goals: c.goals, base: c.base } : null)
  if (!asked) return null
  const all = (asked.base ? SKILL_NAMES.map((skill) => ({ skill, level: asked.base })) : asked.goals).map(typedRow)
  // "base 70" lists only the skills still short of it.
  const rows = asked.base ? all.filter((r) => !r.disabled) : all
  const ready = rows.filter((r) => !r.disabled)
  return {
    viaCommand: !typedAsk.value,
    base: asked.base,
    rows,
    ready,
    hours: ready.reduce((sum, r) => sum + r.hours, 0),
    added: ready.length > 0 && ready.every((r) => sameTarget(tray.targets.value[r.skill], r.target)),
  }
})
// (a row with a way to train and no amount aims for the skill's next milestone)
function addGoalRow(r) {
  if (r.target) tray.setTarget(r.skill, r.target)
  else if (!tray.skills.value.includes(r.skill)) tray.toggleSkill(r.skill)
  if (r.method && tray.methods.value[r.skill] !== r.method) tray.toggleMethod(r.skill, r.method)
}
const addAll = () => typed.value.ready.forEach(addGoalRow)
function toggleTyped() {
  if (typed.value.added) return typed.value.ready.forEach((r) => tray.toggleSkill(r.skill))
  addAll()
}
// Anything already picked goes into the same plan.
// The lines that were made into a plan, for the Recent shortcuts under the search. A line is kept when it is acted on, not as it is typed.
const recentLines = ref(readRecentLines())
const rememberSearch = () => (recentLines.value = rememberLine(query.value))
// A line to try that is already in Recent is not shown twice.
const tryLines = computed(() => EXAMPLES.filter((e) => !recentLines.value.some((r) => r.toLowerCase() === e.toLowerCase())))
const forgetSearch = (line) => (recentLines.value = forgetLine(line))
function makeTyped() {
  if (typed.value?.viaCommand) return makeFromCommand()
  if (!typed.value?.ready.length) return
  rememberSearch()
  track('planner_typed_goal', { goals: typed.value.ready.length, base: !!typed.value.base })
  addAll()
  build()
}

// --- commands: several goals, a time, money, a way to train, settings ---
// What fits in the time asked about: each skill's next milestone that takes no longer, the longest first (the most for the time).
const budgetHours = computed(() => {
  const b = commandOk.value?.budget
  return !b ? 0 : b.playHours ?? b.days * hoursEach.value
})
const budgetRows = computed(() => {
  if (!budgetHours.value || !props.estimate) return []
  return SKILL_NAMES.filter((s) => !locked.value.has(s))
    .map((s) => ({ s, e: props.estimate(s) }))
    .filter(({ e }) => e && e.target != null && e.hours > 0 && e.hours <= budgetHours.value)
    .sort((a, b) => b.e.hours - a.e.hours)
    .slice(0, 12)
    .map(({ s }) => skillRow(s))
})
const budgetLabel = computed(() => (budgetRows.value.length ? `Goals that fit ${formatHours(budgetHours.value)}` : `Nothing fits ${formatHours(budgetHours.value)}`))
const moneyItem = computed(() => (commandOk.value?.afford ? itemGoalById(commandOk.value.afford) : null))
// The price of an item to afford is asked for once it is named.
let releasePrices = null
watch(
  moneyItem,
  (item) => {
    releasePrices?.()
    releasePrices = item ? usePrices([item.name]) : null
  },
  { immediate: true },
)
onBeforeUnmount(() => releasePrices?.())
const MIN_AIM = 1_000_000
const moneyAim = computed(() => {
  const c = commandOk.value
  if (!c) return 0
  if (c.money) return c.money
  const price = moneyItem.value ? midOf(moneyItem.value.name) : null
  return price ? Math.min(100_000_000_000, Math.max(MIN_AIM, Math.round(price))) : 0
})
const goalsHours = computed(() => (typed.value?.ready || []).reduce((sum, r) => sum + r.hours, 0))
// Whether the goals fit the time asked for, and the hours a day that would make them.
const verdict = computed(() => {
  const c = commandOk.value
  if (!c?.deadline || !goalsHours.value) return null
  const total = goalsHours.value
  const hpd = hoursEach.value
  if (c.deadline.playHours != null) {
    const cap = c.deadline.playHours
    return total <= cap
      ? { fits: true, text: `About ${formatHours(total)} of play, so it fits in ${cap} h.` }
      : { fits: false, text: `About ${formatHours(total)} of play, which is ${formatHours(total - cap)} more than ${cap} h.` }
  }
  const days = c.deadline.days
  const takes = Math.ceil(total / hpd)
  if (takes <= days) return { fits: true, text: `About ${formatDays(takes)} at ${hpd} h a day, so it fits in ${formatDays(days)}.` }
  const need = Math.ceil((total / days) * 2) / 2
  if (need > 24) return { fits: false, text: `About ${formatHours(total)} of play. Even at 24 h a day that is more than ${formatDays(days)}.` }
  return { fits: false, need, text: `To finish in ${formatDays(days)} you need about ${need} h a day. At ${hpd} h a day it takes about ${formatDays(takes)}.` }
})
const derivedNotes = computed(() =>
  (commandOk.value?.derived || []).map((d) => {
    const what = d.kind === 'total' ? 'total level' : 'combat level'
    if (d.reached) return `You already have ${what} ${d.from}.`
    const n = (typed.value?.rows || []).length
    return `${what.replace(/^./, (c) => c.toUpperCase())} ${d.from} now: ${n} skill${n === 1 ? '' : 's'} to raise to reach ${d.target}${d.kind === 'total' ? ', the cheapest levels first' : ', the best combat for the XP'}.`
  }),
)
const accountNote = computed(() => (commandOk.value?.account ? accountText(commandOk.value.account).join(', ') : ''))
// What a command does on its own, apart from the goals listed under it: each is a line, with a button when it can be done alone.
const hasPlan = computed(() => commandPlans(commandOk.value) && (typed.value?.ready.length || commandOk.value.quests.length))
const priceText = computed(() => {
  if (!moneyItem.value) return ''
  const price = midOf(moneyItem.value.name)
  return price ? `${itemName(moneyItem.value)} costs about ${formatGp(price).replace(/^\+/, '')}.` : `${itemName(moneyItem.value)} has no Grand Exchange price to aim for.`
})
const cmdNote = ref('')
// A mistyped word put right, offered when nothing matched.
const mean = computed(() => (words.value.length && !type.value ? didYouMean(query.value, { levels: levelsNow.value, locked: locked.value }) : ''))
watch(query, () => (cmdNote.value = ''))
async function applySettings() {
  const c = commandOk.value
  if (!c) return
  if (c.account) emit('account', c.account)
  if (c.hours != null) emit('hours', c.hours)
  // The rows follow the new account and hours once they have come back down.
  if (c.account || c.hours != null) await nextTick()
}
async function makeFromCommand() {
  const c = commandOk.value
  if (!c) return
  const asked = { ...c, rows: typed.value?.ready || [] }
  if (typed.value?.ready.length || c.quests.length || c.items.length) rememberSearch()
  track('planner_command', { goals: asked.rows.length, quests: c.quests.length, items: c.items.length, hours: c.hours != null, account: !!c.account, deadline: !!c.deadline })
  await applySettings()
  const rows = (typed.value?.ready || []).filter((r) => !r.disabled)
  for (const id of c.items) {
    const item = itemGoalById(id)
    if (item && !chasingItem(id) && !tray.items.value.includes(id)) pickItem(item)
  }
  for (const slug of c.quests) if (!tray.quests.value.includes(slug)) tray.toggleQuest(slug)
  rows.forEach(addGoalRow)
  if (tray.skills.value.length || tray.quests.value.length) return build()
  cmdNote.value = c.items.length ? 'Added to your goals.' : c.account || c.hours != null ? 'Done.' : ''
}
function makeMoneyPlan() {
  const c = commandOk.value
  if (!c || !moneyAim.value) return
  rememberSearch()
  track('planner_command_money', { gp: moneyAim.value, afford: !!c.afford })
  applySettings()
  emit('smart', { ...DEFAULT_PROFILE, goal: 'money', moneyGoal: moneyAim.value, hours: c.hours ?? props.hoursPerDay })
}
const useNeededHours = () => emit('hours', verdict.value.need)

// Enter does what the main button under the line does.
function enter() {
  if (typed.value) return makeTyped()
  const c = commandOk.value
  if (!c) return
  if (hasPlan.value || c.items.length || c.account || c.hours != null) return makeFromCommand()
  if (moneyAim.value) makeMoneyPlan()
}

// --- quests that help with a level ---
const done = useDoneQuests()
const router = useRouter()
// The skills being aimed at: the typed goals (a few of them), or the skill the search names.
const helpFor = computed(() => {
  if (typed.value) return typed.value.base || typed.value.ready.length > 3 ? [] : typed.value.ready.filter((r) => r.target).map((r) => ({ skill: r.skill, level: r.target.level || levelAtXp(r.target.xp, true) }))
  const skill = skillNamed(query.value)
  return skill && !locked.value.has(skill) && (!type.value || type.value === 'skills' || type.value === 'quests') ? [{ skill, level: 99 }] : []
})
// With a player, each quest is weighed: the levels it still asks for are trained first, then the quests before it and the quest itself, against the
// time its XP saves on the goal. The list is best first. Without one there is nothing to weigh it by, so the biggest rewards come first.
const weighed = computed(() => props.hasPlayer && !!props.estimate)
const helpGoals = computed(() => Object.fromEntries(helpFor.value.map((g) => [g.skill, g.level])))
function helpRow(skill, level, q) {
  const xp = props.skills ? Object.fromEntries(Object.entries(props.skills).map(([k, v]) => [k, v.xp])) : null
  const missing = goalsForLevels(questRequirements(q.id, confirmations.value).skills, xp)
  const short = missing.length
  const row = {
    key: `help-${q.id}`,
    id: q.id,
    title: q.name,
    sub: [q.xp ? `Gives ${formatNum(q.xp)} ${skill} XP` : `Opens ${q.unlocks}`, weighed.value && short ? `${short} skill${short === 1 ? '' : 's'} to train first` : ''].filter(Boolean).join(' · '),
    figure: !props.hasPlayer ? '' : short ? `${short} skill${short === 1 ? '' : 's'} to train first` : 'Ready to start',
    cost: '',
    tone: '',
    opens: !q.xp,
    added: tray.quests.value.includes(q.id),
  }
  if (!weighed.value) return row
  const minutes = questChain(q.id).filter((id) => !new Set(done.value).has(id) && !doneQuests.value.has(id)).reduce((sum, id) => sum + (getQuest(id)?.minutes || 0), 0)
  const worth = questWorth({
    xp: q.xp,
    goal: { skill, level },
    missing: missing.map((g) => ({ skill: g.skill, level: levelAtXp(g.targetXp, true) })),
    minutes,
    goals: helpGoals.value,
    estimate: props.estimate,
  })
  row.worth = worth
  row.figure = worth.blocked ? 'Not for your build' : `${formatHours(worth.totalHours)} in all`
  if (!worth.blocked && q.xp) {
    // The bottom line, with the quest and its training counted: faster or slower than only training the skill. Within a quarter of an hour is the same.
    const net = Math.abs(worth.netHours)
    row.cost = net < SAME_HOURS ? 'About the same overall' : worth.netHours > 0 ? `Saves ${formatHours(net)} overall` : `${formatHours(net)} slower overall`
    row.tone = net < SAME_HOURS ? 'pf-same' : worth.netHours > 0 ? 'profit' : 'pf-slower'
    if (worth.savedHours >= 0.05) row.sub = `Gives ${formatNum(q.xp)} ${skill} XP, worth ${formatHours(worth.savedHours)} of ${skill}${short ? ` · ${short} skill${short === 1 ? '' : 's'} to train first` : ''}`
  }
  return row
}
// The most listed at once; the pool each skill draws from is wider when the list is ranked, so the best are not cut off before they are weighed.
const HELP_LIMIT = 6
const SAME_HOURS = 0.25
const helpQuests = computed(() => {
  const seen = new Set()
  const many = helpFor.value.length > 1
  const rows = helpFor.value.flatMap(({ skill, level }) =>
    questsForLevel(skill, level, { done: new Set(done.value), rules: props.account, rewards: weighed.value ? (many ? 5 : 8) : many ? 2 : 4, unlocks: many ? 1 : 2 })
      .filter((q) => !seen.has(q.id) && seen.add(q.id))
      .map((q) => helpRow(skill, level, q)),
  )
  return (weighed.value ? rankByWorth(rows) : rows).slice(0, HELP_LIMIT)
})

const allAdded = computed(() => helpQuests.value.every((r) => r.added) && (!typed.value?.ready.length || typed.value.added))
function toggleAll() {
  const on = !allAdded.value
  if (typed.value?.ready.length && typed.value.added !== on) toggleTyped()
  for (const r of helpQuests.value) if (r.added !== on) tray.toggleQuest(r.id)
}

// --- the levels an item takes to use ---
// Which of them the player is short of and could still train.
function itemTraining(item) {
  const needs = itemNeeds(item)
  if (!needs.length) return {}
  if (!props.hasPlayer || !props.estimate) return { needs: needsText(item) }
  const short = []
  const train = []
  const have = []
  for (const n of needs) {
    const e = props.estimate(n.skill, { level: n.level })
    // No estimate: a skill this account never trains. No target: the level is already had, unless a build stops short of it.
    if (e && e.target == null && e.level >= n.level) continue
    short.push(n)
    if (e?.target >= n.level) {
      train.push(n)
      have.push(e.level)
    }
  }
  if (!short.length) return {}
  return {
    needs: `${needsText(item, short)}${train.length === short.length ? ` (you're ${have.join(', ')})` : ", which your account can't train"}`,
    train,
    training: train.length > 0 && train.every((n) => tray.targets.value[n.skill]?.level >= n.level),
  }
}
const trainText = (train) => train.map((n) => `${n.skill} ${n.level}`).join(' and ')
function toggleTraining(train) {
  const added = train.every((n) => tray.targets.value[n.skill]?.level >= n.level)
  for (const n of train) {
    if (added) {
      if (tray.targets.value[n.skill]?.level === n.level) tray.toggleSkill(n.skill)
    } else if (!(tray.targets.value[n.skill]?.level >= n.level)) tray.setTarget(n.skill, { level: n.level })
  }
}

// The skill with the least XP left to 99. Without a player every skill is at level 1, so none is closer than another.
const closest99 = computed(() => {
  if (!props.hasPlayer || !props.estimate) return null
  return (
    SKILL_NAMES.filter((s) => !locked.value.has(s))
      .map((s) => ({ s, e: props.estimate(s, { level: 99 }) }))
      .filter((x) => x.e?.target === 99 && x.e.xp > 0)
      .sort((x, y) => x.e.xp - y.e.xp)[0] || null
  )
})
// The start's few suggestions, one line each: the closest milestone, the closest 99, the closest quest and the plan that suits the account.
const nextSteps = computed(() => {
  if (!home.value) return []
  const steps = []
  const skill = suggested('skills', 1)[0]
  const to99 = closest99.value
  let milestone = null
  if (skill) {
    const e = props.estimate?.(skill.id)
    milestone = { skill: skill.id, target: e?.target }
    const line = [skill.why || 'A popular skill to train', e?.hours ? formatHours(e.hours) : ''].filter(Boolean).join(' · ')
    const added = skill.added && !tray.targets.value[skill.id]
    steps.push({ ...skill, added, label: skill.title, title: e?.target ? `${skill.title} to ${e.target}` : skill.title, line })
  }
  // Left out when the quickest milestone already is that 99.
  if (to99 && !(milestone?.skill === to99.s && milestone.target === 99)) {
    const { s, e } = to99
    const line = ['Your closest 99', `${formatNum(e.xp)} XP`, e.hours ? formatHours(e.hours) : ''].filter(Boolean).join(' · ')
    steps.push({ ...skillRow(s), key: `skill-99-${s}`, to99: true, added: tray.targets.value[s]?.level === 99, label: `${s} to 99`, title: `${s} to 99`, line })
  }
  const quest = suggested('quests', 1)[0]
  if (quest) steps.push({ ...quest, label: quest.title, line: `${quest.why || 'A popular quest'} · ${quest.figure}` })
  const plan = planRows(sources.value.ready.slice(0, 1))[0]
  if (plan) steps.push({ ...plan, line: `Personalized plan · ${plan.days > 1 ? `${formatDays(plan.days)} at ${props.hoursPerDay} h a day` : plan.figure}` })
  return steps
})

// Unfinished quests with no level left to train: nothing to plan, so they are kept out of the list and put in a closed section under it.
const readyQuests = computed(() => {
  if (type.value !== 'quests') return []
  return listedQuests.value.filter((q) => matches(`${q.name} quest`) && !doneQuests.value.has(q.slug) && !tray.quests.value.includes(q.slug) && !goalsForLevels(questRequirements(q.slug, confirmations.value).skills, xp.value).length)
})
const readyKeys = computed(() => new Set(readyQuests.value.map((q) => `quest-${q.slug}`)))
// A search opens it, so what was searched for is in sight.
const readyShown = computed(() => readyOpen.value ?? words.value.length > 0)
watch(words, () => (readyOpen.value = null))
const readyRows = computed(() =>
  readyShown.value
    ? readyQuests.value.map((q) => ({ ...questRow(q), figure: Object.keys(questRequirements(q.slug, confirmations.value).skills).length ? 'You have the levels' : 'No levels needed' }))
    : [],
)

// --- suggestions asked for in words: "afk training", "money making", "easy quests", "rare items" ---
// Answered whichever kind is chosen above, since the words say what is wanted.
const intent = computed(() => searchIntent(query.value))
const EFFORT = { AFK: 'AFK', Low: 'Low effort', Medium: 'Medium effort', High: 'High effort' }
function methodRow({ skill, method, rate, gp, later }) {
  return {
    key: `method-${method.id}`,
    kind: 'method',
    id: method.id,
    skill,
    title: method.name,
    image: skillIconSrc(skill),
    sub: `${skill} · from level ${method.minLevel} · ${EFFORT[method.intensity]}`,
    why: method.requirements ? `Needs: ${method.requirements}` : '',
    figure: `${formatNum(rate)} XP/h`,
    cost: gp == null ? '' : gp ? `${gpText(gp)}/h` : 'no cost',
    profit: gp > 0,
    added: tray.skills.value.includes(skill) && tray.methods.value[skill] === method.id,
    // A higher-level way is shown so it can be aimed for, not picked yet (with no player nobody's levels are known).
    state: later && props.hasPlayer ? `Level ${method.minLevel}` : '',
    disabled: later && props.hasPlayer,
  }
}
const QUEST_HARDNESS = { easy: ['Novice', 'Intermediate'], hard: ['Master', 'Grandmaster'] }
const asked = computed(() => {
  const ask = intent.value
  if (!ask) return null
  if (ask.kind === 'training') {
    const open = SKILL_NAMES.filter((s) => !locked.value.has(s))
    const picks = trainingPicks({ ...ask, skills: ask.skills.filter((s) => !locked.value.has(s)) }, { skills: open, levels: levelsNow.value, confirmations: confirmations.value, account: props.account })
    const note = props.hasPlayer ? 'For your levels' : 'From level 1. Add your name above to see yours'
    return { key: 'skills', label: trainingLabel(ask), note, list: picks, make: methodRow }
  }
  if (ask.kind === 'quests') {
    const list = questsInOrder.value.filter((q) => {
      if (q.slug === QUEST_CAPE || doneQuests.value.has(q.slug)) return false
      const data = getQuest(q.slug)
      return (!ask.difficulty || QUEST_HARDNESS[ask.difficulty].includes(data.difficulty)) && (!ask.length || LENGTH_CLASS[data.length] === ask.length)
    })
    const words = [ask.difficulty === 'easy' ? 'Easy' : ask.difficulty === 'hard' ? 'Hard' : '', ask.length || ''].filter(Boolean).join(', ')
    return { key: 'quests', label: `${words.replace(/^./, (c) => c.toUpperCase())} quests`, note: '', list, make: questRow }
  }
  const list = ITEM_GOALS.filter((i) => difficultyRank(i) != null).sort((x, y) => (ask.order === 'easy' ? 1 : -1) * (difficultyRank(x) - difficultyRank(y)))
  return { key: 'items', label: ask.order === 'easy' ? 'Easiest items to get' : 'Hardest items to get', note: '', list, make: itemRow }
})
// Training answers are short enough to show whole; the quest and item ones carry on as they are scrolled.
const askedRows = computed(() => (asked.value ? (intent.value.kind === 'training' ? asked.value.list : asked.value.list.slice(0, shown.value)).map(asked.value.make) : []))

// Sections of rows. With a kind chosen: its recommended goals and then everything else. Searching with none: a few of every kind.
const found = computed(() => {
  const searching = words.value.length > 0
  const hits = (k) => sources.value[k].filter((c) => matches(c.text))
  const rowsOf = (k, list) => (k === 'ready' ? planRows(list) : list.map(make))
  const groups = []
  const add = (k, rows, extra = {}) => rows.length && groups.push({ id: k, key: k, icon: k, label: '', see: false, total: rows.length, rows, ...extra })

  // A command lists the quests and items it names, and what fits the time it asks about
  if (commandOk.value) {
    const c = commandOk.value
    const quests = c.quests.map((slug) => questPool.value.find((q) => q.slug === slug)).filter(Boolean)
    add('quests', quests.map(questRow), { label: 'Quests' })
    const ids = [...c.items, ...(c.afford && !c.items.includes(c.afford) ? [c.afford] : [])]
    add('items', ids.map(itemGoalById).filter(Boolean).map(itemRow), { label: 'Items' })
    if (c.budget) add('skills', budgetRows.value, { label: budgetLabel.value, note: props.hasPlayer ? 'Your next milestones' : 'From level 1. Add your name above to see yours' })
    return groups
  }

  if (asked.value) {
    const { key, label, note, list } = asked.value
    add(key, askedRows.value, { label, note, total: list.length })
    return groups
  }

  if (!type.value) {
    if (!searching) return groups
    for (const k of KINDS) {
      const list = hits(k.key)
      // the plans' button is called 'plans'; their rows are 'ready'
      add(k.key, rowsOf(k.key, list.slice(0, FOUND)), { key: k.key, label: k.label, icon: k.icon || k.key, see: list.length > FOUND, total: list.length, tab: k.key === 'ready' ? 'plans' : k.key })
    }
    return groups
  }

  const k = type.value
  if (k === 'plans') {
    add('ready', planRows(hits('ready')))
    return groups
  }
  // In order of difficulty there is one list, so nothing is held out of it as a recommendation.
  const order = k === 'items' ? SORTS.find((o) => o.value && o.value === sort.value) : null
  const picks = searching || order || filtered.value ? [] : suggested(k, PICKS)
  add(k, picks, { id: `${k}-rec`, icon: 'ready', label: props.hasPlayer ? 'Recommended for you' : 'Recommended' })
  const picked = new Set(picks.map((r) => r.key))
  // (a picked row's key is its kind and id, so the same goal is not listed twice)
  const rest = hits(k).filter((c) => !picked.has(c.key) && !readyKeys.value.has(c.key))
  // Easiest or hardest first, with the items that have no single rate at the end either way.
  if (order) rest.sort((x, y) => (x.rank === null) - (y.rank === null) || (order.value === 'easy' ? x.rank - y.rank : y.rank - x.rank))
  // The Skills list is always whole.
  const cap = k === 'skills' ? rest.length : shown.value
  const label = order ? order.label : k === 'quests' && filtered.value ? `${rest.length} matching quest${rest.length === 1 ? '' : 's'}` : k === 'skills' ? (props.hasPlayer ? 'To your next milestone' : 'From level 1. Add your name above to see yours') : picks.length ? `All ${k}` : ''
  const note = k === 'quests' && !searching ? [!status.value && doneFits.value.length ? `${doneFits.value.length} completed, hidden` : '', readyQuests.value.length ? `${readyQuests.value.length} ready, at the bottom` : ''].filter(Boolean).join(' · ') : ''
  add(k, rest.slice(0, cap).map(make), { label, note, total: rest.length })
  return groups
})
const hidden = computed(() => {
  if (asked.value) return Math.max(asked.value.list.length - askedRows.value.length, 0)
  const k = type.value
  if (!k || k === 'plans' || k === 'skills') return 0
  const listed = found.value.reduce((sum, g) => sum + g.rows.length, 0)
  return Math.max(sources.value[k].filter((c) => matches(c.text) && !readyKeys.value.has(c.key)).length - listed, 0)
})

function toggle(r) {
  if (r.kind === 'method') return tray.toggleMethod(r.skill, r.id)
  if (r.to99) return r.added ? tray.toggleSkill(r.id) : tray.setTarget(r.id, { level: 99 })
  // A skill picked with a goal of its own and then for its milestone changes target rather than leaving the plan.
  if (r.kind === 'skill') return !r.added && tray.targets.value[r.id] ? tray.clearTarget(r.id) : tray.toggleSkill(r.id)
  if (r.kind === 'quest') return tray.toggleQuest(r.id)
  if (r.added) return dropItem(r.id)
  pickItem(r.item)
}
function pickItem(item) {
  // The kill count now, so the goal can say how many kills have gone into it since it was set.
  addItemGoal(item.id, item.activity && activities.value.length ? killsFor({}, item, activities.value) : null, 'planner_start')
  tray.addItem(item.id)
}
// Pressing an item opens its page, which shows what it takes and asks whether to add it. Back returns to this list as it was left.
function openItem(item) {
  const params = new URLSearchParams()
  if (type.value) params.set('type', type.value)
  if (query.value.trim()) params.set('q', query.value.trim())
  const here = `${window.location.pathname}${params.size ? `?${params}` : ''}`
  window.history.replaceState({ ...window.history.state, current: here }, '', here)
  router.push({ ...itemGoalTo(item), state: { fromSearch: true } })
}
// The whole of an item's row does that, apart from the things in it that do something of their own.
function openRow(event, r) {
  if (r.item && !event.target.closest('button, a, [role="tooltip"]')) openItem(r.item)
}
function dropItem(id) {
  removeItemGoal(id)
  tray.dropItem(id)
}
// An item taken off somewhere else is not "added" any more.
watch(itemGoals, () => tray.items.value.filter((id) => !chasingItem(id)).forEach(tray.dropItem), { deep: true })

const targetLabel = (s) => {
  const t = tray.targets.value[s]
  const way = getMethod(tray.methods.value[s])?.name
  return `${t ? `${s} to ${t.xp ? `${formatNum(t.xp)} XP` : t.level}` : s}${way ? ` (${way})` : ''}`
}
// The skills and quests waiting to become a plan (items are goals as soon as they are added).
const picked = computed(() => [...tray.skills.value.map(targetLabel), ...tray.quests.value.map((slug) => (slug === QUEST_CAPE ? CAPE.name : getQuest(slug)?.name || slug))])

function build() {
  track('planner_tray_build', { skills: tray.skills.value.length, quests: tray.quests.value.length, items: tray.items.value.length })
  emit('build', { skills: [...tray.skills.value], quests: [...tray.quests.value], ...(Object.keys(tray.targets.value).length && { targets: { ...tray.targets.value } }), ...(Object.keys(tray.methods.value).length && { methods: { ...tray.methods.value } }) })
}
onMounted(() => tray.items.value.filter((id) => !chasingItem(id)).forEach(tray.dropItem))
</script>
