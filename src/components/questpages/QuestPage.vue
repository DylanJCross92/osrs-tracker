<template>
  <div class="calc-dir planner tr qpg">
    <nav class="qpg-crumbs" aria-label="Breadcrumb">
      <RouterLink to="/quests">Quests</RouterLink><span aria-hidden="true">/</span>
      <RouterLink to="/quests/all">All quests</RouterLink><span aria-hidden="true">/</span>
      <span aria-current="page">{{ page.name }}</span>
    </nav>

    <header class="tr-head">
      <h1>{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <dl class="tr-figures tr-glance" aria-label="At a glance">
      <div v-if="page.difficulty"><dt>Difficulty</dt><dd>{{ page.difficulty }}</dd></div>
      <div v-if="page.length"><dt>Length</dt><dd>{{ page.length }}</dd></div>
      <div><dt>First run</dt><dd>{{ page.timeText }}</dd></div>
      <div v-if="page.before.length"><dt>With quests first</dt><dd>{{ page.chain.timeText }}</dd></div>
      <div v-if="page.qp"><dt>Quest points</dt><dd>{{ page.qp }}</dd></div>
      <div v-if="page.combat"><dt>Combat level</dt><dd>{{ page.combatGuess ? '~' : '' }}{{ page.combat }}</dd></div>
    </dl>

    <section v-if="page.story.length" class="tr-sec" aria-labelledby="qpg-about">
      <h2 id="qpg-about">About {{ page.name }}</h2>
      <p v-for="(p, i) in page.story" :key="i">{{ p }}</p>
    </section>

    <section class="tr-sec" aria-labelledby="qpg-needs">
      <h2 id="qpg-needs">Before you start</h2>
      <p v-if="page.start" class="qpg-start"><b>Where it starts:</b> {{ page.start }}</p>
      <dl class="qpg-req">
        <div v-if="!hasNeeds" class="qpg-req-none">
          <dt>Requirements</dt>
          <dd><b>None.</b> No skill levels, quest points or other quests are listed on the OSRS Wiki.</dd>
        </div>
        <div v-if="page.own.length">
          <dt>Skill levels</dt>
          <dd>
            <ul class="qpg-needs">
              <li v-for="r in page.own" :key="r.skill"><img :src="skillIconSrc(r.skill)" alt="" width="20" height="20" />{{ r.level }} {{ r.skill }}</li>
            </ul>
            <small v-if="extraLevels.length">The quests before it also ask for {{ extraLevels.map((l) => `${l.level} ${l.skill}`).join(', ') }}.</small>
          </dd>
        </div>
        <div v-else-if="extraLevels.length">
          <dt>Skill levels</dt>
          <dd>
            <small>None for the quest itself, but the quests before it ask for:</small>
            <ul class="qpg-needs">
              <li v-for="r in extraLevels" :key="r.skill"><img :src="skillIconSrc(r.skill)" alt="" width="20" height="20" />{{ r.level }} {{ r.skill }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="page.qpReq || page.chain.qp">
          <dt>Quest points</dt>
          <dd><b>{{ page.qpReq || page.chain.qp }}</b></dd>
        </div>
        <div v-if="page.before.length">
          <dt>Quests first</dt>
          <dd>
            <details class="qpg-first" :open="page.before.length <= 8">
              <summary><b>{{ page.before.length }} {{ page.before.length === 1 ? 'quest' : 'quests' }}</b>, {{ page.chain.timeText }} in all with this one</summary>
              <ol class="qpg-chain">
                <li v-for="b in page.before" :key="b.name">
                  <RouterLink v-if="b.path" :to="b.path">{{ b.name }}</RouterLink><span v-else>{{ b.name }}</span>
                  <small>{{ minutesText(b.minutes) }}</small>
                </li>
              </ol>
            </details>
          </dd>
        </div>
        <div v-if="page.items.length">
          <dt>Bring</dt>
          <dd>
            <ul class="qpg-items">
              <li v-for="(it, i) in page.items" :key="i" :class="`d${it.d}`">{{ it.t }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="page.other.length || page.note">
          <dt>Also</dt>
          <dd>
            <ul class="qpg-items">
              <li v-for="t in page.other" :key="t">{{ t }}</li>
              <li v-if="page.note">{{ page.note }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="page.recommended.length || page.combat">
          <dt>Recommended</dt>
          <dd>
            <ul class="qpg-items">
              <li v-if="page.combat && !page.recommended.some((r) => /combat level/i.test(r.t))">Combat level {{ page.combatGuess ? 'about ' : '' }}{{ page.combat }}</li>
              <li v-for="(it, i) in page.recommended" :key="i" :class="`d${it.d}`">{{ it.t }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="page.kills.length">
          <dt>Enemies</dt>
          <dd>
            <ul class="qpg-items">
              <li v-for="(it, i) in page.kills" :key="i" :class="`d${it.d}`">{{ it.t }}</li>
            </ul>
          </dd>
        </div>
      </dl>
    </section>

    <section v-if="page.rewards.length || page.lamps.length || page.qp" class="tr-sec" aria-labelledby="qpg-gives">
      <h2 id="qpg-gives">What it gives</h2>
      <table v-if="page.worth.length" class="qpg-worth">
        <caption class="sr-only">Experience given and what it is worth in training time</caption>
        <thead>
          <tr><th>Skill</th><th>XP</th><th v-for="l in WORTH_LEVELS" :key="l" scope="col">At level {{ l }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="w in page.worth" :key="w.skill">
            <td><img :src="skillIconSrc(w.skill)" alt="" width="20" height="20" />{{ w.skill }}</td>
            <td>{{ formatNum(w.xp) }}</td>
            <td v-for="(c, i) in w.cells" :key="i" :class="{ 'qpg-dim': !c }" :title="c ? `${c.method}: to level ${c.toLevel}${c.capped ? ' (level 99 caps it)' : ''}` : ''">{{ c ? c.hoursText : '-' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="page.worth.length" class="planner-hint">The time columns are the hours the fastest method open at that level takes to earn the same XP, so a quest is worth more the slower the skill. A dash means the quest asks for more than that level.</p>
      <ul v-if="page.lamps.length" class="qpg-lamps">
        <li v-for="l in page.lamps" :key="l.text">{{ l.text }} from a lamp{{ l.skills ? `: ${l.skills}` : '' }}</li>
      </ul>
      <p v-if="page.qp">{{ page.qp }} quest {{ page.qp === 1 ? 'point' : 'points' }}.</p>
      <p v-if="page.rewardNote">{{ page.rewardNote }}</p>
    </section>

    <section v-if="page.opens.quests.length || page.opens.methods.length" class="tr-sec" aria-labelledby="qpg-opens">
      <h2 id="qpg-opens">What it opens</h2>
      <div class="qpg-two">
        <div v-if="page.opens.quests.length">
          <h3>Quests that need it</h3>
          <ul>
            <li v-for="o in page.opens.quests" :key="o.name"><RouterLink v-if="o.path" :to="o.path">{{ o.name }}</RouterLink><span v-else>{{ o.name }}</span></li>
          </ul>
        </div>
        <div v-if="page.opens.methods.length">
          <h3>Training methods that need it</h3>
          <ul>
            <li v-for="m in page.opens.methods" :key="m.path">
              <RouterLink :to="m.path">{{ m.name }}</RouterLink>
              <small>{{ m.skill }}, from level {{ m.level }}{{ m.via ? `, through ${m.via}` : '' }}</small>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section class="tr-sec qpg-cta" aria-label="Plan this quest">
      <RouterLink class="btn btn-primary" :to="{ name: 'questRoute', params: { slug: page.id } }">Plan {{ page.name }} for my account →</RouterLink>
      <span class="planner-hint">Your levels, the quests you have done and what is left to train first. Free, no sign-up.</span>
    </section>

    <section v-if="page.faq.length" class="tr-sec goal-faq" aria-labelledby="qpg-faq">
      <h2 id="qpg-faq">Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section v-if="page.related.quests.length" class="tr-sec" aria-labelledby="qpg-related">
      <h2 id="qpg-related">Other quests that give {{ page.related.skill }} XP</h2>
      <ol class="qpg-rows">
        <li v-for="r in page.related.quests" :key="r.name">
          <RouterLink :to="r.path">{{ r.name }}</RouterLink><span class="qpg-xp">{{ formatNum(r.xp) }} XP</span><span class="qpg-time">{{ minutesText(r.minutes) }}</span>
        </li>
      </ol>
      <p><RouterLink :to="page.related.path">All quests that give {{ page.related.skill }} XP →</RouterLink></p>
    </section>

    <p class="qpg-source">
      The description, items and recommendations are the OSRS Wiki's words (CC BY-NC-SA 3.0); requirements, rewards and length are from it too, last read {{ checked }}. Times are a first run, not a speedrun.
      <a v-if="page.wiki" :href="page.wiki" target="_blank" rel="noopener">The Wiki's walkthrough for {{ page.name }}</a>.
    </p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { WORTH_LEVELS } from '@/data/questPages'
import { formatNum, formatHours } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({ page: { type: Object, required: true }, checked: { type: String, default: '' } })
// What the quests before it ask for that the quest itself does not (a higher level, or a skill it does not name).
const extraLevels = computed(() => props.page.chain.levels.filter((l) => l.level > (props.page.own.find((o) => o.skill === l.skill)?.level || 0)))
// Nothing to meet before starting (items to bring are listed apart): no skill level, quest point or quest.
const hasNeeds = computed(() => !!(props.page.own.length || props.page.qpReq || props.page.before.length || extraLevels.value.length))
const minutesText = (m) => formatHours(m / 60)
</script>
