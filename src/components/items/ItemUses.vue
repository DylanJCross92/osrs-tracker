<template>
  <div v-if="facts.has" class="gxs">
    <div v-if="facts.gathered.length || facts.makes.length || (facts.farm && facts.farm.role === 'harvest')" class="gxs-block">
      <h3 class="gxs-h">Where it comes from</h3>
      <ul class="gxs-list">
        <li v-for="g in facts.gathered" :key="g.method.id">
          <RouterLink :to="linkOf(g.method).path" class="gxs-link">{{ g.method.name }}</RouterLink>
          <span class="gxs-meta">{{ g.method.skill }} {{ g.method.minLevel }}</span>
        </li>
        <li v-for="r in facts.makes" :key="r.method.id">
          <RouterLink :to="linkOf(r.method).path" class="gxs-link">{{ r.method.name }}</RouterLink>
          <span class="gxs-meta">{{ r.method.skill }} {{ r.method.minLevel }} · from {{ r.inputs.map(([n, q]) => `${q > 1 ? `${q} ` : ''}${n}`).join(' + ') }}</span>
        </li>
        <li v-if="facts.farm && facts.farm.role === 'harvest'">
          <RouterLink class="gxs-link" to="/guides/farming">Farming</RouterLink>
          <span class="gxs-meta">Farming {{ facts.farm.crop.level }} · grown from {{ facts.farm.crop.seed }}</span>
        </li>
      </ul>
      <ul v-if="facts.places.length" class="gx-method-list gxs-places" aria-label="On the skill maps">
        <li v-for="p in facts.places" :key="p.path"><RouterLink :to="p.path" class="gxh-chip">{{ p.spot }} <small>{{ p.skill }} map</small></RouterLink></li>
      </ul>
    </div>

    <div v-if="facts.training.length || facts.usedIn.length || (facts.farm && facts.farm.role === 'seed')" class="gxs-block">
      <h3 class="gxs-h">What it is used for</h3>
      <ul class="gxs-list">
        <li v-for="t in facts.training" :key="`${t.skill}${t.level}${t.xp}${t.perAction}`">
          <RouterLink :to="linkOf(t.methods[0]).path" class="gxs-link">{{ t.skill }}</RouterLink>
          <span class="gxs-meta">
            from level {{ t.level }} · {{ xpText(t.xp) }} XP {{ t.perAction === 1 ? 'each' : `an action, using ${t.perAction} of them` }}<template v-if="t.approx"> (estimate)</template>
            <template v-if="t.extra.length"> · with {{ t.extra.map((e) => e.name).join(', ') }}</template>
          </span>
        </li>
        <li v-for="r in facts.usedIn" :key="r.method.id">
          <RouterLink :to="linkOf(r.method).path" class="gxs-link">{{ r.method.name }}</RouterLink>
          <span class="gxs-meta">{{ r.method.skill }} {{ r.method.minLevel }}<template v-if="r.outputs.length"> · makes {{ r.outputs.map(([n]) => n).join(', ') }}</template></span>
        </li>
        <li v-if="facts.farm && facts.farm.role === 'seed'">
          <RouterLink class="gxs-link" to="/guides/farming">Farming</RouterLink>
          <span class="gxs-meta">plant at level {{ facts.farm.crop.level }} · grows {{ facts.farm.crop.out?.[0]?.[0] || facts.farm.crop.name }} · {{ xpText(facts.farm.crop.xp) }} XP a harvest</span>
        </li>
      </ul>
    </div>
    <p class="gxs-fine">What the site tracks, not every use an item has. The <a :href="wikiUrl" target="_blank" rel="noopener">OSRS Wiki</a> has the rest.</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { hasMethodPage, methodPath } from '@/data/methodPages'
import { SKILL_INFO } from '@/data/skillInfo'

// `facts` is data/itemUses.js itemFacts() for the item.
const props = defineProps({ item: { type: Object, required: true }, facts: { type: Object, required: true } })
const SKILL_SLUG = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))
const linkOf = (m) => ({ path: hasMethodPage(m) ? methodPath(m) : `/calculators/${SKILL_SLUG[m.skill] || m.skill.toLowerCase()}` })
const xpText = (n) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 10) / 10))
const wikiUrl = computed(() => `https://oldschool.runescape.wiki/w/${encodeURIComponent(props.item.name.replace(/ /g, '_'))}`)
</script>
