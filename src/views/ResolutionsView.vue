<template>
  <div class="rsl">
    <!-- The pitch and the name box -->
    <header class="rsl-hero">
      <!-- Fireworks in the empty space beside the pitch (never behind any text; left out on a phone) -->
      <div class="rsl-fireworks" aria-hidden="true">
        <svg viewBox="0 0 360 320" focusable="false">
          <g v-for="(b, i) in BURSTS" :key="i" class="rsl-burst" :style="{ transformOrigin: `${b.x}px ${b.y}px`, animationDelay: b.delay }">
            <line v-for="(r, k) in b.rays" :key="k" :x1="r.x1" :y1="r.y1" :x2="r.x2" :y2="r.y2" :stroke="b.color" stroke-width="3" stroke-linecap="round" />
            <circle v-for="(r, k) in b.rays" :key="`t${k}`" :cx="r.tx" :cy="r.ty" r="3.2" :fill="b.color" />
            <circle :cx="b.x" :cy="b.y" r="5" :fill="b.color" />
          </g>
          <circle v-for="(s, i) in STARS" :key="`s${i}`" class="rsl-star" :cx="s.x" :cy="s.y" :r="s.r" :style="{ animationDelay: s.delay }" />
        </svg>
      </div>
      <p class="rsl-kicker"><span class="rsl-spark" aria-hidden="true">✦</span>New year, new goals</p>
      <h1>Your <span class="rsl-year">{{ year }}</span> OSRS resolutions</h1>
      <p class="rsl-count"><i aria-hidden="true" />{{ countdown }}</p>
      <p class="rsl-sub">Pick what you want to finish this year. We work out the hours from your real stats and tell you if it fits, and when it would be done.</p>
      <div class="rsl-who">
        <PlannerPlayerBox
          v-model:username="typed"
          :player="player"
          :editing="false"
          :looking-up="loading"
          :lookup-error="error"
          :suggestions="suggestions"
          :show-recent="focused && !typed.trim()"
          placeholder="Your OSRS name"
          @submit="submit"
          @change="change"
          @pick="pick"
          @focus="focused = true"
          @blur="onBlur"
        >
          <template #hint>
            <p v-if="loading" class="pt-hint">Reading your stats…</p>
            <span v-else hidden />
          </template>
        </PlannerPlayerBox>
      </div>
      <ul class="rsl-trust" aria-label="Good to know">
        <li>Free</li>
        <li>No sign-up</li>
        <li>Hours from the planner</li>
      </ul>
    </header>

    <!-- 1. What -->
    <section class="rsl-sec" aria-labelledby="rsl-pick">
      <h2 id="rsl-pick"><span class="rsl-n">1</span>What do you want to do?</h2>
      <div class="rsl-chips" role="group" aria-label="Resolutions">
        <button
          v-for="p in PRESETS"
          :key="p.id"
          type="button"
          class="rsl-chip"
          :class="{ 'is-on': chosen.includes(p.id) }"
          :aria-pressed="chosen.includes(p.id)"
          @click="toggle(p.id)"
        >
          <img v-if="p.cape" :src="capeImage(p.cape)" alt="" width="28" height="28" loading="lazy" />
          <span v-else class="rsl-badge" aria-hidden="true">{{ p.badge }}</span>
          <span class="rsl-chip-text"><b>{{ p.title }}</b><small>{{ p.blurb }}</small></span>
        </button>
        <button v-for="g in ownGoals" :key="g.id" type="button" class="rsl-chip is-on" aria-pressed="true" :title="'Tap to remove'" @click="toggle(g.id)">
          <img v-if="g.skill" :src="skillIconSrc(g.skill)" alt="" width="28" height="28" />
          <ItemPicture v-else :icon="g.item.icon" :name="g.item.name" :size="28" class="rsl-chip-item" width="28" height="28" />
          <span class="rsl-chip-text"><b>{{ g.title }}</b><small>{{ g.blurb }}</small></span>
          <span class="rsl-chip-x" aria-hidden="true">×</span>
        </button>
      </div>

      <!-- Hidden until asked for: two previews side by side, one for skills and one for items; tapping one opens it -->
      <div class="rsl-more">
        <h3 class="rsl-more-title">Or select your own goals</h3>
        <div class="rsl-more-tiles">
          <button v-for="t in OWN_TILES" :key="t.id" type="button" class="rsl-more-tile" :class="{ 'is-on': ownPanel === t.id }" :aria-expanded="ownPanel === t.id" :aria-controls="`rsl-own-${t.id}`" @click="togglePanel(t.id)">
            <span class="rsl-more-icons" aria-hidden="true">
              <template v-if="t.id === 'skills'"><img v-for="s in PREVIEW_SKILLS" :key="s" :src="skillIconSrc(s)" alt="" width="28" height="28" /></template>
              <template v-else><ItemPicture v-for="i in previewItems" :key="i.id" :icon="i.icon" :name="i.name" :size="28" width="28" height="28" /></template>
            </span>
            <span class="rsl-more-head"><b>{{ t.title }}</b><em v-if="ownCount[t.id]">{{ ownCount[t.id] }} added</em></span>
            <small>{{ t.blurb }}</small>
            <span class="rsl-more-chev" aria-hidden="true" />
          </button>
        </div>

      <!-- Your own goal: any skill, to a level or an amount of XP -->
      <div v-show="ownPanel === 'skills'" id="rsl-own-skills" class="rsl-own" role="group" aria-label="Add your own goal">
        <div ref="skillsWrap" class="rsl-skills-wrap">
          <div class="rsl-skills" role="group" aria-label="Skills">
            <button v-for="skill in SKILL_NAMES" :key="skill" type="button" class="rsl-skill" :class="{ 'is-on': ownSkill === skill, 'is-picked': !!planned.get(skill) }" :title="planned.get(skill) ? `In your plan: ${planned.get(skill)}. Tap to change it.` : null" :aria-pressed="ownSkill === skill" :aria-expanded="ownSkill === skill" @click="pickSkill(skill, $event)">
              <img :src="skillIconSrc(skill)" alt="" width="24" height="24" loading="lazy" />
              <span>{{ skill }}</span>
              <em v-if="planned.get(skill)" class="rsl-planned" aria-label="In your plan">{{ planned.get(skill) }} ✓</em>
            </button>
          </div>
          <!-- A small popup beside the skill: the level or XP to reach, and a date to hit it by -->
          <form v-if="ownSkill" class="rsl-pop" :style="popStyle" role="dialog" :aria-label="`${ownSkill} goal`" @submit.prevent="addOwn()" @keydown.esc="closePop">
            <span class="rsl-pop-arrow" :style="{ left: popArrow }" aria-hidden="true" />
            <div class="rsl-pop-head">
              <img :src="skillIconSrc(ownSkill)" alt="" width="28" height="28" />
              <b>{{ ownSkill }} to…</b>
              <div class="rsl-unit" role="group" aria-label="Level or XP">
                <button type="button" :class="{ 'is-on': ownUnit === 'level' }" :aria-pressed="ownUnit === 'level'" @click="setUnit('level')">Level</button>
                <button type="button" :class="{ 'is-on': ownUnit === 'xp' }" :aria-pressed="ownUnit === 'xp'" @click="setUnit('xp')">XP</button>
              </div>
              <button type="button" class="rsl-pop-x" aria-label="Close" @click="closePop">×</button>
            </div>
            <div class="rsl-quick-goals">
              <button v-for="q in quickTargets" :key="q.text" type="button" class="rsl-q" :class="{ 'is-on': ownTarget === q.text }" :aria-pressed="ownTarget === q.text" @click="ownTarget = q.text">{{ q.label }}</button>
            </div>
            <input v-model="ownTarget" class="rsl-own-input" type="text" inputmode="decimal" autocomplete="off" :placeholder="ownUnit === 'level' ? 'Or type a level' : 'Or type XP, like 13m'" :aria-label="ownUnit === 'level' ? 'Target level' : 'Target XP'" :aria-invalid="!!ownError" />
            <label class="rsl-pop-date">
              <span>Hit it by <small>(optional)</small></span>
              <input v-model="ownDate" type="date" :min="dateMin" :max="dateMax" />
            </label>
            <div class="rsl-quick-goals">
              <button v-for="d in quickDates" :key="d.label" type="button" class="rsl-q" :class="{ 'is-on': ownDate === d.date }" :aria-pressed="ownDate === d.date" @click="ownDate = ownDate === d.date ? '' : d.date">{{ d.label }}</button>
            </div>
            <p v-if="popPreview" class="rsl-pop-preview" :class="`is-${popPreview.tone}`"><b>{{ popPreview.headline }}.</b> {{ popPreview.detail }}</p>
            <p v-if="ownError" class="rsl-own-error" role="alert">{{ ownError }}</p>
            <button type="submit" class="btn btn-primary rsl-own-add">{{ chosen.some((x) => skillOfResolution(x) === ownSkill) ? 'Replace goal' : 'Add goal' }}</button>
          </form>
        </div>
        <p v-if="!ownSkill" class="rsl-own-hint">Then pick a level or XP, and a date if you want one. It counts from your {{ player ? 'real' : 'example' }} XP.</p>
      </div>

      <!-- Items to get this year: the drops and capes from the item goals page, each with the chance of having it by the end of the year -->
      <div v-show="ownPanel === 'items'" id="rsl-own-items" class="rsl-own rsl-items" role="group" aria-label="Add an item you want">
        <div class="rsl-groups" role="group" aria-label="Where the item comes from">
          <button v-for="g in itemGroups" :key="g" type="button" class="rsl-grp" :class="{ 'is-on': itemGroup === g }" :aria-pressed="itemGroup === g" @click="pickGroup(g)">{{ g }}</button>
        </div>
        <div ref="itemsWrap" class="rsl-skills-wrap">
          <div class="rsl-itemgrid" role="group" aria-label="Items">
            <button v-for="it in shownItems" :key="it.id" type="button" class="rsl-item" :class="{ 'is-on': ownItem === it.id, 'is-picked': itemPicked(it.id) }" :aria-pressed="itemPicked(it.id)" :aria-expanded="ownItem === it.id" @click="pickItem(it, $event)">
              <ItemPicture :icon="it.icon" :name="it.name" :size="28" width="28" height="28" loading="lazy" />
              <span>{{ it.name.replace(/ \((uncharged|empty)\)$/, '') }}</span>
            </button>
          </div>
          <form v-if="itemPop" class="rsl-pop" :style="itemPopStyle" role="dialog" :aria-label="`${itemPop.name} goal`" @submit.prevent="addItem()" @keydown.esc="closeItemPop">
            <span class="rsl-pop-arrow" :style="{ left: itemPopArrow }" aria-hidden="true" />
            <div class="rsl-pop-head">
              <ItemPicture :icon="itemPop.icon" :name="itemPop.name" :size="28" width="28" height="28" />
              <b>{{ itemPop.name.replace(/ \((uncharged|empty)\)$/, '') }}</b>
              <button type="button" class="rsl-pop-x" aria-label="Close" @click="closeItemPop">×</button>
            </div>
            <p class="rsl-pop-sub">{{ itemPop.source }}<template v-if="itemPop.kind !== 'completion'"> · {{ rateLine(itemPop) }}</template></p>
            <template v-if="itemPop.kind !== 'completion'">
              <span class="rsl-pop-label">{{ unitWord(itemPop) }}s a week</span>
              <div class="rsl-quick-goals">
                <button v-for="n in ITEM_PACES" :key="n" type="button" class="rsl-q" :class="{ 'is-on': Number(itemWeek) === n }" :aria-pressed="Number(itemWeek) === n" @click="itemWeek = String(n)">{{ n }}</button>
              </div>
              <input v-model="itemWeek" class="rsl-own-input" type="text" inputmode="numeric" autocomplete="off" :placeholder="`Or type how many ${unitWord(itemPop)}s a week`" :aria-label="`${unitWord(itemPop)}s a week`" :aria-invalid="!!itemError" />
            </template>
            <p v-else class="rsl-pop-preview is-goal"><b>{{ itemPreview?.headline }}.</b> {{ itemPreview?.detail }}</p>
            <p v-if="itemPop.kind !== 'completion' && itemPreview" class="rsl-pop-preview" :class="`is-${itemPreview.tone}`"><b>{{ itemPreview.headline }}.</b> {{ itemPreview.detail }}</p>
            <p v-if="itemPop.note" class="rsl-pop-note">{{ itemPop.note }}</p>
            <p v-if="itemError" class="rsl-own-error" role="alert">{{ itemError }}</p>
            <button type="submit" class="btn btn-primary rsl-own-add">{{ itemPicked(itemPop.id) ? 'Update goal' : 'Add goal' }}</button>
          </form>
        </div>
      </div>
      </div>
    </section>

    <!-- 2. How much you play -->
    <section class="rsl-sec" aria-labelledby="rsl-pace">
      <h2 id="rsl-pace"><span class="rsl-n">2</span>How much do you play?</h2>
      <!-- The number can be typed: any amount up to every hour in a week -->
      <div class="rsl-pace-out">
        <input v-model="hoursText" class="rsl-hours" type="text" inputmode="numeric" autocomplete="off" aria-label="Hours a week" :aria-describedby="'rsl-hours-hint'" @input="typeHours" @blur="hoursText = String(hoursPerWeek)" @keydown.enter.prevent="$event.target.blur()" />
        <span>hours a week</span>
        <small>about {{ perDay }} a day</small>
      </div>
      <!-- Minus and plus for one hour at a time, a big handle to drag, and the usual amounts one tap away -->
      <div class="rsl-dial">
        <button type="button" class="rsl-step" aria-label="One hour a week less" :disabled="hoursPerWeek <= MIN_HOURS_PER_WEEK" @click="nudge(-1)">−</button>
        <input :value="Math.min(hoursPerWeek, SLIDER_MAX_HOURS)" class="rsl-range" type="range" :min="MIN_HOURS_PER_WEEK" :max="SLIDER_MAX_HOURS" step="1" aria-label="Hours a week (the slider goes to 60, type any number up to 168)" :style="{ '--fill': fill }" @input="hoursPerWeek = Number($event.target.value)" />
        <button type="button" class="rsl-step" aria-label="One hour a week more" :disabled="hoursPerWeek >= MAX_HOURS_PER_WEEK" @click="nudge(1)">+</button>
      </div>
      <div class="rsl-quick" role="group" aria-label="Usual amounts">
        <button v-for="h in QUICK" :key="h" type="button" class="rsl-q" :class="{ 'is-on': hoursPerWeek === h }" :aria-pressed="hoursPerWeek === h" @click="hoursPerWeek = h">{{ h }} h</button>
      </div>
      <p id="rsl-hours-hint" class="rsl-own-hint">Type any number, up to {{ MAX_HOURS_PER_WEEK }}: that is every hour in a week.</p>
      <!-- How to train: the planner's own ways of picking methods -->
      <h3 id="rsl-style" class="rsl-style-h">How do you want to train?</h3>
      <div class="rsl-quick rsl-style" role="group" aria-labelledby="rsl-style">
        <button v-for="s in STRATEGIES" :key="s.id" type="button" class="rsl-q" :class="{ 'is-on': strategy === s.id }" :aria-pressed="strategy === s.id" @click="strategy = s.id">{{ s.label }}</button>
      </div>
      <p class="rsl-own-hint">{{ strategyHint }}.</p>
    </section>

    <!-- 3. The answer -->
    <section class="rsl-sec" aria-labelledby="rsl-answer">
      <h2 id="rsl-answer"><span class="rsl-n">3</span>Does it fit in {{ year }}?</h2>
      <p v-if="!player" class="rsl-example">An example account, not yours. <button type="button" class="btn-text" @click="toTop">Type your name</button> to see your own.</p>

      <!-- What it all comes to, in one line (with a little celebration when everything fits) -->
      <div v-if="!loading && result.items.length" class="rsl-verdict" :class="`is-${summary.tone}`" role="status">
        <span class="rsl-confetti" aria-hidden="true"><i v-for="p in confetti" :key="p.id" :style="p.style" /></span>
        <b>{{ summary.big }}</b>
        <small>{{ summary.small }}</small>
      </div>

      <div v-if="loading" class="rsl-rows dash-sk" aria-busy="true" aria-label="Working it out">
        <div v-for="n in 3" :key="n" class="rsl-row" aria-hidden="true"><div class="rsl-row-main"><b class="sk sk-w140">Resolution</b><small class="sk sk-w100">Hours</small></div><div class="rsl-row-when"><b class="sk sk-w120">By Month 0000</b></div></div>
      </div>
      <p v-else-if="!result.items.length" class="rsl-empty">Pick at least one resolution above.</p>
      <template v-else>
        <!-- The year as a schedule: one goal after another, each starting where the last ended -->
        <ul class="rsl-gantt rsl-rows" :aria-label="`Your ${year} schedule`">
          <li class="rsl-gantt-months" aria-hidden="true"><span /><div class="rsl-months"><span v-for="m in MONTHS" :key="m">{{ m }}</span></div></li>
          <li v-for="(s, k) in schedule.segments" :key="s.id" class="rsl-row rsl-gantt-row" :class="[`is-${s.tone}`, { 'is-movable': schedule.segments.length > 1, 'is-dragging': dragId === s.id, 'drop-before': dragId && overId === s.id && dragId !== s.id, 'drop-after': dragId && overEnd && k === schedule.segments.length - 1 }]" :draggable="schedule.segments.length > 1" @dragstart="dragStart(s.id, $event)" @dragover="dragOver(s.id, k, $event)" @drop="dropRow($event)" @dragend="dragEnd">
            <div class="rsl-row-main rsl-gantt-label">
              <img v-if="s.skill" :src="skillIconSrc(s.skill)" alt="" width="24" height="24" />
              <img v-else-if="s.cape" :src="capeImage(s.cape)" alt="" width="24" height="24" />
              <i v-else class="rsl-gantt-dot" aria-hidden="true" />
              <span><b>{{ s.title }}</b><small>{{ rangeText(s) }}</small></span>
              <span v-if="schedule.segments.length > 1" class="rsl-move" role="group" :aria-label="`Move ${s.title}`">
                <button type="button" :disabled="k === 0" :aria-label="`Do ${s.title} earlier`" @click="move(s.id, -1)"><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
                <button type="button" :disabled="k === schedule.segments.length - 1" :aria-label="`Do ${s.title} later`" @click="move(s.id, 1)"><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
              </span>
            </div>
            <div class="rsl-gantt-track" aria-hidden="true">
              <i class="rsl-gbar" :class="{ 'is-over': s.tone === 'short' }" :style="{ left: pct(s.left), width: pct(s.width) }"><em v-if="s.width > 0.1">{{ formatHours(s.hours) }}</em></i>
              <i v-if="s.mark != null" class="rsl-flag" :style="{ left: pct(s.mark) }" />
            </div>
          </li>
          <li v-for="it in schedule.rolling" :key="it.id" class="rsl-row rsl-gantt-row is-rolling" :class="`is-${verdictOf(it.id).tone}`">
            <div class="rsl-row-main rsl-gantt-label">
              <ItemPicture :icon="it.item.icon" :name="it.item.name" :size="24" class="rsl-chip-item" width="24" height="24" />
              <span><b>{{ it.title }}</b><small>{{ verdictOf(it.id).headline }}</small></span>
            </div>
            <div class="rsl-gantt-track" aria-hidden="true"><i class="rsl-gbar is-rolling" :class="{ 'is-over': !it.fits }" style="left: 0%; width: 100%" /></div>
          </li>
          <li v-for="it in schedule.done" :key="it.id" class="rsl-row rsl-gantt-row is-done">
            <div class="rsl-row-main rsl-gantt-label">
              <img v-if="it.skill" :src="skillIconSrc(it.skill)" alt="" width="24" height="24" />
              <img v-else-if="it.cape" :src="capeImage(it.cape)" alt="" width="24" height="24" />
              <i v-else class="rsl-gantt-dot" aria-hidden="true" />
              <span><b>{{ it.title }}</b><small>Already done</small></span>
            </div>
            <div class="rsl-gantt-track" aria-hidden="true" />
          </li>
          <li v-if="schedule.finish" class="rsl-gantt-finish" :class="schedule.over ? 'is-short' : 'is-fits'">
            <div class="rsl-gantt-label"><i class="rsl-gantt-dot is-star" aria-hidden="true" /><span><b>{{ schedule.over ? 'Past the year' : 'Finish line' }}</b><small>{{ finishText }} · {{ formatHours(result.together.hours) }}</small></span></div>
            <div class="rsl-gantt-track" aria-hidden="true"><i class="rsl-gstar" :style="{ left: pct(finishAt) }" /></div>
          </li>
        </ul>
        <p v-if="schedule.segments.length > 1" class="rsl-own-hint rsl-order-note">
          <template v-if="ordered">In the order you chose. <button type="button" class="btn-text" @click="quickestFirst">Back to quickest first</button></template>
          <template v-else>Quickest first. Drag a goal, or use its arrows, to choose what you do first.</template>
        </p>
        <!-- Make them real: the planner gets a goal for each skill, from the player's own XP -->
        <div v-if="plannable.length" class="rsl-plan">
          <button type="button" class="btn btn-primary" :disabled="!player" @click="toPlanner(plannableGoals, 'all')">Set {{ plannable.length > 1 ? 'these' : 'this' }} as goals in the planner →</button>
          <p v-if="!player" class="rsl-own-hint">Type your name above to set goals from your own stats.</p>
          <p v-else class="rsl-own-hint">Each skill becomes a goal with its best route{{ hasQuestCape ? '. Tick the quest cape off in the ' : '' }}<template v-if="hasQuestCape"><RouterLink :to="{ name: 'quests' }">quest tracker</RouterLink></template>.</p>
        </div>
      </template>
    </section>

    <!-- Kept for you: saved with the account, and brought into Discord by /resolutions -->
    <section v-if="chosen.length" class="rsl-sec rsl-saved" aria-label="Keep your resolutions">
      <template v-if="loggedIn">
        <p><b>Saved to your account.</b> They are here again on any device.</p>
        <label class="rsl-saved-check">
          <input v-model="discordOn" type="checkbox" />
          <span>Bring them into Discord when I use <code>/resolutions</code> <small>(for the player you linked with <code>/me set</code>, once you have claimed it)</small></span>
        </label>
      </template>
      <p v-else><RouterLink :to="{ name: 'login' }">Sign in</RouterLink> to keep these on your account and bring them into Discord with <code>/resolutions</code>.</p>
    </section>

    <!-- 4. Share it -->
    <section v-if="player && result.items.length" class="rsl-sec rsl-share" aria-labelledby="rsl-share">
      <h2 id="rsl-share"><span class="rsl-n">4</span>Post it</h2>
      <p class="rsl-sub">A picture for Reddit, Discord or a clan chat. Tell people yours and ask what theirs are.</p>
      <button type="button" class="rsl-preview share-preview" :disabled="!blob" :aria-label="blob ? 'Download your resolutions picture' : 'Drawing the picture'" @click="downloadImage">
        <span class="share-modal-preview">
          <span v-if="!blob && !imageFailed" class="empty-hint">Drawing your card…</span>
          <span v-else-if="imageFailed" class="empty-hint">Could not draw the picture.</span>
          <img v-if="previewUrl" :src="previewUrl" :alt="`${player.displayName}'s ${year} OSRS resolutions`" />
        </span>
      </button>
      <div class="rsl-actions">
        <CopyButton class="btn btn-primary" :disabled="!blob" :action="downloadImage" done-label="Saved!"><ShareIcon name="download" />Download image</CopyButton>
        <CopyButton v-if="canCopyImage" class="btn btn-ghost" :disabled="!blob" :action="copyImage"><ShareIcon name="image" />Copy image</CopyButton>
        <CopyButton class="btn btn-ghost" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="track('resolutions_share', { method: 'reddit' })"><ShareIcon name="reddit" />Reddit</a>
        <a class="btn btn-ghost" :href="xUrl" target="_blank" rel="noopener" @click="track('resolutions_share', { method: 'x' })"><ShareIcon name="x" />Post on X</a>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More</button>
      </div>
      <p class="empty-hint">Posts cannot carry the picture for you: download or copy it, then attach it.</p>
    </section>

    <!-- Where this goes next -->
    <section class="rsl-sec rsl-next" aria-label="Turn it into a plan">
      <h2>Ready to start?</h2>
      <p>The <RouterLink to="/planner">Account Planner</RouterLink> turns any of these into a step by step plan with the best method at every level, and your <RouterLink to="/quests">quest tracker</RouterLink> takes finished quests off the quest cape. See your year so far in <RouterLink :to="wrappedLink">OSRS Wrapped</RouterLink>.</p>
    </section>
  </div>
</template>

<script setup>
import ItemPicture from '@/components/ItemPicture.vue'
import '@/assets/css/resolutions.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CopyButton from '@/components/CopyButton.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { playersApi } from '@/api/players'
import { useAuth } from '@/composables/useAuth'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { useToast } from '@/composables/useToast'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { SAMPLE_LEVELS } from '@/utils/homeSamplePlan'
import { track } from '@/utils/analytics'
import { countdownText } from '@/utils/resolutionYear'
import { capeImage } from '@/utils/capeImage'
import { addGoalsToPlan } from '@/utils/addGoalToPlan'
import { setPageMeta } from '@/utils/pageMeta'
import { AUTO_FAST, GLOBAL_STRATEGY, formatHours, xpAtLevel } from '@/utils/planner'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { readSavedResolutions, writeSavedResolutions } from '@/utils/savedResolutions'
import { saveRouteImage } from '@/utils/routeImage'
import { ITEM_GROUPS } from '@/data/itemGoals'
import { rateText, unitOf } from '@/utils/itemGoals'
import { drawResolutionImage, resolutionFileName } from '@/utils/resolutionImage'
import {
  MAX_HOURS_PER_WEEK,
  MIN_HOURS_PER_WEEK,
  PRESETS,
  STRATEGIES,
  SLIDER_MAX_HOURS,
  cardModel,
  describeResolution,
  goalFromInput,
  headline,
  itemOfResolution,
  skillOfResolution,
  itemResolutionId,
  scheduleResolutions,
  chanceText,
  mergeGoals,
  parseResolutionQuery,
  planResolutions,
  resolutionItems,
  resolutionQuery,
  resolutionYear,
  splitDeadline,
  verdict,
  withDeadline,
} from '@/utils/resolutions'

// New year's resolutions for an OSRS account. Everything is worked out in the browser from the planner's own engine; the page keeps nothing, and the link
// carries the choices (?u=name&r=max-cape,s-slayer&h=15) so a post can open on the same answer.
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const year = resolutionYear()
const QUICK = [5, 10, 15, 20, 30, 40]
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

// The fireworks: three bursts of rays in gold, cream and amber, drawn once. Each starts small and blooms, one after another.
const ray = (b, i, n, a, z) => ({ x1: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * 0.34, y1: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * 0.34, x2: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * z, y2: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * z, tx: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * (z + 0.12), ty: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * (z + 0.12) })
const BURSTS = [
  { x: 110, y: 120, r: 92, color: '#f0c976', delay: '0s', a: 0 },
  { x: 255, y: 70, r: 62, color: '#fff1c4', delay: '1.3s', a: 0.2 },
  { x: 250, y: 215, r: 72, color: '#e0a04a', delay: '2.6s', a: 0.12 },
].map((b) => ({ ...b, rays: Array.from({ length: 14 }, (_, i) => ray(b, i, 14, b.a, 0.82)) }))
const STARS = [
  { x: 40, y: 40, r: 3, delay: '0.4s' }, { x: 330, y: 150, r: 2.6, delay: '1.1s' }, { x: 175, y: 275, r: 2.4, delay: '2s' }, { x: 320, y: 20, r: 2.2, delay: '2.8s' }, { x: 30, y: 250, r: 2.6, delay: '1.7s' },
]

setPageMeta({
  title: `OSRS New Year's Resolutions ${year}: Will Your Goals Fit?`,
  description: `Pick your ${year} OSRS goals, like max cape or quest cape, and see how many hours each takes from your real stats, whether it fits in the year and when you would finish. Free.`,
  path: '/resolutions',
})

const { player, loading, error, load, clear } = useTrackerPlayer()
const doneQuests = useDoneQuests()

// What was asked for in the link, if anything.
const asked = parseResolutionQuery(route.query)
// With no goals in the link, the page opens on what this person set up before (kept in the browser, and on their account when signed in).
const saved = asked.ids.length ? null : readSavedResolutions()
const savedIds = (saved?.ids || []).filter((id) => describeResolution(id))
const restored = !!savedIds.length
const chosen = ref(asked.ids.length ? asked.ids : restored ? savedIds : ['max-cape'])
// The order to do them in: the quickest first until the arrows are used, and after that the order of the list.
const ordered = ref(asked.ids.length ? !!asked.ordered : restored ? !!saved.ordered : false)
// How to train: the quickest way by default, or the cheapest, a balance, or less focused play. It changes the hours.
const strategy = ref(asked.strategy || (restored && STRATEGIES.some((s) => s.id === saved.strategy || s.token === saved.strategy) ? STRATEGIES.find((s) => s.id === saved.strategy || s.token === saved.strategy).id : AUTO_FAST))
const strategyHint = computed(() => STRATEGIES.find((s) => s.id === strategy.value)?.hint || '')
const hoursPerWeek = ref(asked.ids.length || !restored ? asked.hoursPerWeek : Number(saved.hoursPerWeek) || asked.hoursPerWeek)
// The goals in one skill (99, or the person's own level or XP) are shown as chips of their own, after the presets.
// The skills that already have a goal on the list above, and what the goal is ("99", "13M XP"), shown on their tiles.
const planned = computed(() => new Map(chosen.value.map(describeResolution).filter((g) => g?.skill).map((g) => [g.skill, g.title.replace(`${g.skill} to `, '').replace(` ${g.skill}`, '')])))
const ownGoals = computed(() => chosen.value.map(describeResolution).filter((g) => g?.skill || g?.item))
// How far along the slider the handle is, so the track can be filled up to it.
const fill = computed(() => `${((Math.min(hoursPerWeek.value, SLIDER_MAX_HOURS) - MIN_HOURS_PER_WEEK) / (SLIDER_MAX_HOURS - MIN_HOURS_PER_WEEK)) * 100}%`)
// The typed hours: a whole number from 1 to 168 sets the pace as it is typed (more than 168 becomes 168); an empty or half-typed box leaves the pace as it was until it is left.
const hoursText = ref(String(hoursPerWeek.value))
function typeHours() {
  const digits = String(hoursText.value).replace(/\D/g, '').slice(0, 4)
  const n = Number(digits)
  hoursText.value = digits && n > MAX_HOURS_PER_WEEK ? String(MAX_HOURS_PER_WEEK) : digits
  const v = Number(hoursText.value)
  if (v >= MIN_HOURS_PER_WEEK) hoursPerWeek.value = v
}
watch(hoursPerWeek, (v) => {
  if (Number(hoursText.value) !== v) hoursText.value = String(v)
})
const nudge = (by) => (hoursPerWeek.value = Math.min(MAX_HOURS_PER_WEEK, Math.max(MIN_HOURS_PER_WEEK, hoursPerWeek.value + by)))
// The countdown to the new year, kept fresh every half minute.
const now = ref(new Date())
let tick = null
onMounted(() => (tick = setInterval(() => (now.value = new Date()), 30_000)))
onBeforeUnmount(() => clearInterval(tick))
const countdown = computed(() => countdownText(year, now.value))
const pct = (f) => `${Math.round(f * 1000) / 10}%`
// The year as a schedule: the goals end to end (utils/resolutions.js scheduleResolutions), each with the verdict the lanes used to show.
const schedule = computed(() => scheduleResolutions(result.value))
// Move a goal one place earlier or later on the timeline. The first move fixes the order as it is on screen, and the goal then swaps places with its neighbor.
function move(id, step) {
  const ids = schedule.value.segments.map((s) => s.id)
  const at = ids.indexOf(id)
  const other = ids[at + step]
  if (at < 0 || !other) return
  moveBefore(id, step < 0 ? other : ids[at + step + 1] || null, 'arrow')
}
// Put a goal in front of another one (or last when `beforeId` is null). Used by the arrows and by dragging, and the first move fixes the order as it is on screen.
function moveBefore(id, beforeId, how) {
  const shown = schedule.value.segments.map((s) => s.id)
  if (!shown.includes(id) || id === beforeId || (beforeId && !shown.includes(beforeId))) return
  const base = ordered.value ? chosen.value : [...shown, ...chosen.value.filter((x) => !shown.includes(x))]
  // work on the goals on the timeline, and keep the ones that are not on it (items, done) where they are in the list
  const line = base.filter((x) => shown.includes(x)).filter((x) => x !== id)
  line.splice(beforeId ? line.indexOf(beforeId) : line.length, 0, id)
  let n = 0
  const next = base.map((x) => (shown.includes(x) ? line[n++] : x))
  if (next.join() === base.join() && ordered.value) return
  ordered.value = true
  chosen.value = next
  track('resolutions_reorder', { how })
}
// Dragging a row: the row being dragged, and the row it is over (the line shows above it, or under the last one).
const dragId = ref(null)
const overId = ref(null)
const overEnd = ref(false)
function dragStart(id, e) {
  dragId.value = id
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }
}
function dragOver(id, k, e) {
  if (!dragId.value) return
  e.preventDefault()
  const box = e.currentTarget.getBoundingClientRect()
  const lower = e.clientY > box.top + box.height / 2
  const last = k === schedule.value.segments.length - 1
  overEnd.value = lower && last
  overId.value = overEnd.value ? null : lower ? schedule.value.segments[k + 1].id : id
}
function dropRow(e) {
  if (!dragId.value) return
  e.preventDefault()
  moveBefore(dragId.value, overEnd.value ? null : overId.value, 'drag')
  dragEnd()
}
function dragEnd() {
  dragId.value = null
  overId.value = null
  overEnd.value = false
}
function quickestFirst() {
  ordered.value = false
}
const shortDay = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() > year ? { year: 'numeric' } : {}) })
const rangeText = (s) => `${shortDay(s.start)} to ${shortDay(s.finish)} · ${formatHours(s.hours)}${s.item?.waitDays ? ' · crops growing' : ''}${s.late ? ` · after your ${shortDay(s.deadline)} date` : s.over ? ` · past ${year}` : ''}`
const finishAt = computed(() => Math.min(Math.max((schedule.value.finish.getTime() - new Date(year, 0, 1).getTime()) / (result.value.span.end.getTime() - new Date(year, 0, 1).getTime()), 0), 1))
const finishText = computed(() => (schedule.value.finish ? `All done by ${schedule.value.finish.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''))
const verdictById = computed(() => new Map(result.value.items.map((it, i) => [it.id, verdicts.value[i]])))
const verdictOf = (id) => verdictById.value.get(id) || { tone: 'fits', headline: '', detail: '' }

const perDay = computed(() => {
  const d = hoursPerWeek.value / 7
  return d < 1 ? `${Math.round(d * 60)} min` : `${Math.round(d * 10) / 10} h`
})

// The same name box as everywhere else: recent players, typeahead of tracked players, and a name we do not know yet is added in one go.
const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(suggestTimer))
async function loadNamed(name) {
  suggestions.value = []
  await load(name, { typed: true })
}
const submit = () => loadNamed(typed.value)
function pick(p) {
  typed.value = p.displayName || p.username
  loadNamed(typed.value)
}
function onBlur() {
  focused.value = false
  if (!player.value && typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && load(typed.value, { typed: true }), 150)
}
function change() {
  clear()
  typed.value = ''
}
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
// A link with a name opens on that player. The visitor's own saved player may be loading at the same moment, so wait for it. The name from a link
// is not typed by the visitor, so it never becomes "their" player.
onMounted(() => {
  if (!asked.name) return
  const open = () => {
    if (!player.value || player.value.displayName.toLowerCase() !== asked.name.toLowerCase()) load(asked.name)
  }
  if (!loading.value) return open()
  const stop = watch(loading, (v) => {
    if (v) return
    stop()
    open()
  })
})

// The answer. Without a player it is for the sample account, said so on the page, and nothing can be shared.
const sampleSkills = Object.fromEntries(SKILL_NAMES.map((s) => [s, { xp: xpAtLevel(SAMPLE_LEVELS[s] || (s === 'Hitpoints' ? 10 : 1)) }]))
const skillsNow = computed(() => player.value?.latest?.skills || sampleSkills)
const result = computed(() => planResolutions(chosen.value, { skills: skillsNow.value, doneQuests: doneQuests.value, hoursPerWeek: hoursPerWeek.value, ordered: ordered.value, strategy: strategy.value }))
const verdicts = computed(() => result.value.items.map((it) => verdict(it, year, hoursPerWeek.value)))
const together = computed(() => verdict({ ...result.value.together, done: false }, year, hoursPerWeek.value))

// The planner: every skill goal of the chosen resolutions (a skill two of them share once, at its highest target), from the player's own XP.
const plannable = computed(() => result.value.items.filter((i) => !i.done && i.goals?.length))
const plannableGoals = computed(() => mergeGoals(plannable.value.map((i) => i.goals)))
const hasQuestCape = computed(() => result.value.items.some((i) => i.id === 'quest-cape' && !i.done))
function toPlanner(goals, from) {
  if (!player.value || !goals.length) return
  track('resolutions_to_planner', { from, goals: goals.length })
  // A style other than the fastest goes with the goals, so the planner works them out the same way.
  const styled = strategy.value === AUTO_FAST ? goals : goals.map((g) => (g.methodId === GLOBAL_STRATEGY ? { ...g, methodId: strategy.value } : g))
  router.push(addGoalsToPlan({ goals: styled, hoursPerDay: Math.max(0.5, Math.round((hoursPerWeek.value / 7) * 2) / 2), username: player.value.username }))
}
// The one line above the rows, and a little celebration the moment everything comes to fit (a burst of confetti inside that line, never over the page).
const openItems = computed(() => result.value.items.filter((i) => !i.done && i.kind !== 'item'))
const dropRows = computed(() => result.value.items.filter((i) => i.kind === 'item'))
const allFit = computed(() => openItems.value.length > 0 && result.value.together.fits)
const summary = computed(() => {
  if (!openItems.value.length && dropRows.value.length) return { tone: dropRows.value.every((i) => i.fits) ? 'fits' : 'short', big: headline(result.value), small: 'Drops are down to luck, so these are chances, not promises.' }
  if (!openItems.value.length) return { tone: 'fits', big: 'Already done', small: 'Every one of these is finished. Time for a bigger goal?' }
  const big = headline(result.value)
  return allFit.value
    ? { tone: 'fits', big, small: `It all fits in ${year}. Go get it.` }
    : { tone: 'short', big, small: 'Play a little more, or leave a goal out, and it fits.' }
})
const confetti = ref([])
let confettiTimer = null
const unit = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const CONFETTI_COLORS = ['#f0c976', '#fff1c4', '#e0a04a', '#7cb869', '#d9af52']
function celebrate() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  confetti.value = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    style: { left: `${Math.round(unit(i, 1) * 100)}%`, '--dx': `${Math.round((unit(i, 2) - 0.5) * 90)}px`, '--rot': `${Math.round(unit(i, 3) * 720 - 360)}deg`, animationDelay: `${(unit(i, 4) * 0.35).toFixed(2)}s`, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length] },
  }))
  clearTimeout(confettiTimer)
  confettiTimer = setTimeout(() => (confetti.value = []), 2400)
}
watch(allFit, (now2, was) => now2 && !was && celebrate())
onBeforeUnmount(() => clearTimeout(confettiTimer))

function toggle(id) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter((x) => x !== id) : [...chosen.value, id]
  track('resolutions_pick', { id })
}
// Your own goal: a skill and a level or an amount of XP. A skill has one goal at a time.
const ownSkill = ref('')
const ownDate = ref('')
const skillsWrap = ref(null)
const popStyle = ref({})
const popArrow = ref('24px')
const ownUnit = ref('level')
const ownTarget = ref('')
const ownError = ref('')
function setUnit(unit) {
  ownUnit.value = unit
  ownError.value = ''
}
// Just the three that people aim for: the other levels and amounts can still be typed.
const QUICK_LEVELS = [80, 90, 99]
const QUICK_XP = [['13M', '13m'], ['50M', '50m'], ['200M', '200m']]
const quickTargets = computed(() => (ownUnit.value === 'level' ? QUICK_LEVELS.map((n) => ({ text: String(n), label: String(n) })) : QUICK_XP.map(([label, text]) => ({ text, label: `${label} XP` }))))
// The popup sits under the tile that was tapped, as far left as keeps it on the page, with its little arrow pointing at the tile.
function pickSkill(skill, event) {
  if (ownSkill.value === skill) return closePop()
  ownSkill.value = skill
  ownTarget.value = ''
  ownError.value = ''
  closeItemPop()
  const spot = popSpot(event, skillsWrap.value)
  popStyle.value = spot.style
  popArrow.value = spot.arrow
  nextTick(showPop)
}
// Where a popup goes: under the tile, as far left as keeps it on the page, with its little arrow pointing at the tile.
function popSpot(event, wrap) {
  const tile = event?.currentTarget
  if (!tile || !wrap?.clientWidth) return { style: {}, arrow: '24px' }
  const width = Math.min(340, wrap.clientWidth)
  const left = Math.max(0, Math.min(tile.offsetLeft, wrap.clientWidth - width))
  return { style: { left: `${left}px`, top: `${tile.offsetTop + tile.offsetHeight + 10}px` }, arrow: `${Math.max(16, Math.min(tile.offsetLeft + tile.offsetWidth / 2 - left, width - 16))}px` }
}
// Bring the whole popup into view if it is cut off by the bottom of the screen (it keeps clear of the sticky bars).
function showPop() {
  document.querySelector('.rsl-pop')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}
function closePop() {
  ownSkill.value = ''
  ownTarget.value = ''
  ownDate.value = ''
  ownError.value = ''
}
function onDocClick(e) {
  if (ownSkill.value && skillsWrap.value && !skillsWrap.value.contains(e.target)) closePop()
  if (ownItem.value && itemsWrap.value && !itemsWrap.value.contains(e.target)) closeItemPop()
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

// The two previews: tapping one opens its picker underneath (only one at a time, and a popup that was open closes).
const OWN_TILES = [
  { id: 'skills', title: 'Skills', blurb: 'Any of the 24, to a level or an amount of XP, with a date if you like' },
  { id: 'items', title: 'Items and others', blurb: 'Drops and capes, with your chance of getting them this year' },
]
const PREVIEW_SKILLS = ['Attack', 'Magic', 'Slayer', 'Mining', 'Cooking', 'Farming']
const previewItems = ['twisted-bow', 'scythe-of-vitur', 'fire-cape', 'abyssal-whip', 'dragon-claws', 'infernal-cape'].map((id) => resolutionItems().find((i) => i.id === id)).filter(Boolean)
const ownPanel = ref('')
function togglePanel(id) {
  ownPanel.value = ownPanel.value === id ? '' : id
  closePop()
  closeItemPop()
}
const ownCount = computed(() => ({ skills: ownGoals.value.filter((g) => g.skill).length, items: ownGoals.value.filter((g) => g.item).length }))

// Items: the drops and challenge capes of the item goals page, by where they come from. A tap opens a popup for how many raids or kills a week.
const itemGroups = ITEM_GROUPS.filter((g) => resolutionItems().some((i) => i.group === g))
const itemGroup = ref(itemGroups[0])
const shownItems = computed(() => resolutionItems().filter((i) => i.group === itemGroup.value))
const ITEM_PACES = [1, 3, 5, 10, 20, 40]
const itemsWrap = ref(null)
const ownItem = ref('')
const itemWeek = ref('')
const itemError = ref('')
const itemPopStyle = ref({})
const itemPopArrow = ref('24px')
const itemPop = computed(() => (ownItem.value ? resolutionItems().find((i) => i.id === ownItem.value) || null : null))
const itemPicked = (id) => chosen.value.some((x) => itemOfResolution(x)?.item.id === id)
const unitWord = (item) => unitOf(item)
const rateLine = (item) => `${rateText(item.rate, item.approx)} per ${unitOf(item)}`
function pickGroup(g) {
  itemGroup.value = g
  closeItemPop()
}
function pickItem(item, event) {
  if (ownItem.value === item.id) return closeItemPop()
  closePop()
  ownItem.value = item.id
  itemError.value = ''
  // opens on the pace already chosen for it, or the usual one
  const had = chosen.value.map(itemOfResolution).find((x) => x?.item.id === item.id)
  itemWeek.value = item.kind === 'completion' ? '' : String(had ? had.perWeek : 10)
  const spot = popSpot(event, itemsWrap.value)
  itemPopStyle.value = spot.style
  itemPopArrow.value = spot.arrow
  nextTick(showPop)
}
function closeItemPop() {
  ownItem.value = ''
  itemWeek.value = ''
  itemError.value = ''
}
// What the item would come to at the kills a week typed, worked out as it is filled in.
const itemPreview = computed(() => {
  const item = itemPop.value
  if (!item) return null
  const n = Number(itemWeek.value)
  if (item.kind !== 'completion' && !(Number.isInteger(n) && n >= 1)) return null
  const it = planResolutions([itemResolutionId(item.id, item.kind === 'completion' ? 0 : n)], { skills: skillsNow.value, now: now.value }).items[0]
  return it ? verdict(it, year, hoursPerWeek.value) : null
})
function addItem() {
  const item = itemPop.value
  if (!item) return
  const n = Number(itemWeek.value)
  if (item.kind !== 'completion' && !(Number.isInteger(n) && n >= 1 && n <= 1000)) {
    itemError.value = `Enter a whole number from 1 to 1,000 ${unitOf(item)}s a week.`
    return
  }
  const id = itemResolutionId(item.id, item.kind === 'completion' ? 0 : n)
  // the same item with another pace is the same goal: it is replaced, not listed twice
  chosen.value = [...chosen.value.filter((x) => itemOfResolution(x)?.item.id !== item.id), id]
  track('resolutions_pick', { id: `item:${item.id}` })
  closeItemPop()
}

// The date to hit it by: from tomorrow to the end of the year after next, with a few quick picks.
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateMin = computed(() => isoDay(new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate() + 1)))
const dateMax = `${year + 1}-12-31`
const quickDates = computed(() => {
  const n = now.value
  const inMonths = (m) => isoDay(new Date(n.getFullYear(), n.getMonth() + m, n.getDate()))
  return [
    { label: '3 months', date: inMonths(3) },
    { label: '6 months', date: inMonths(6) },
    { label: `End of ${year}`, date: `${year}-12-31` },
  ]
})
// What the goal in the popup would come to, worked out as it is filled in.
const popId = computed(() => {
  if (!ownSkill.value || !String(ownTarget.value).trim()) return null
  const r = goalFromInput(ownSkill.value, ownUnit.value, ownTarget.value)
  return r.id ? withDeadline(r.id, ownDate.value) : null
})
const popPreview = computed(() => {
  if (!popId.value) return null
  const it = planResolutions([popId.value], { skills: skillsNow.value, doneQuests: doneQuests.value, hoursPerWeek: hoursPerWeek.value, now: now.value, strategy: strategy.value }).items[0]
  if (!it) return null
  const v = verdict(it, year, hoursPerWeek.value)
  return v.tone === 'done' ? { tone: 'done', headline: 'Already there.', detail: 'You are past this one, so it would add nothing.' } : v
})
watch(() => !!popPreview.value, () => nextTick(showPop))
// Add goal (or Enter) puts the chosen level or XP, and its date if there is one, on the list. A skill has one goal, so a new one for the same skill replaces the old one.
function addOwn() {
  const r = goalFromInput(ownSkill.value, ownUnit.value, ownTarget.value)
  if (r.error) {
    ownError.value = r.error
    return
  }
  const id = withDeadline(r.id, ownDate.value)
  // a skill has one goal: another target or date for it replaces the old goal (in the same place on the list), so it is never listed twice
  const skill = skillOfResolution(id)
  const at = chosen.value.findIndex((x) => skillOfResolution(x) === skill)
  const rest = chosen.value.filter((x) => skillOfResolution(x) !== skill)
  chosen.value = at < 0 ? [...rest, id] : [...rest.slice(0, at), id, ...rest.slice(at)]
  track('resolutions_pick', { id: r.id, dated: !!ownDate.value })
  closePop()
}

// The link keeps the page in step with what is chosen, so copying the address bar shares the same answer.
const query = computed(() => resolutionQuery({ name: player.value?.displayName || '', ids: chosen.value, hoursPerWeek: hoursPerWeek.value, ordered: ordered.value, strategy: strategy.value }))
let queryTimer = null
watch(
  query,
  (q) => {
    clearTimeout(queryTimer)
    queryTimer = setTimeout(() => router.replace({ query: q }).catch(() => {}), 400)
  },
  { deep: true },
)
onBeforeUnmount(() => clearTimeout(queryTimer))

// Keeping them: every change to the goals, the hours or the way to train is saved (the browser's copy goes up to the account when signed in). A link someone
// opened is not saved over their own until they change something themselves.
const { loggedIn } = useAuth()
const discordOn = ref(saved ? saved.discord !== false : true)
let touched = false
watch([chosen, hoursPerWeek, ordered, strategy, discordOn], () => (touched = true), { deep: true })
const saveKey = computed(() => {
  const name = player.value?.displayName || ''
  const model = player.value && result.value.items.length ? cardModel(result.value, { name }) : null
  return JSON.stringify({
    ids: chosen.value,
    hoursPerWeek: hoursPerWeek.value,
    ordered: ordered.value,
    strategy: STRATEGIES.find((s) => s.id === strategy.value)?.token || 'fast',
    discord: discordOn.value,
    year,
    // The link that opens the page on these goals (the bot links to it).
    query: Object.entries(query.value).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ',')}`).join('&'),
    ...(name ? { name } : {}),
    // What the page says about them for this player, so the Discord bot can show it.
    ...(model ? { summary: { headline: model.pictureHeadline || model.headline, pace: model.pace, rows: model.rows.map((r) => ({ title: r.title, when: r.when, tone: r.tone })) } } : {}),
  })
})
let saveTimer = null
watch(saveKey, (key) => {
  clearTimeout(saveTimer)
  if (!touched && !restored) return
  if (!chosen.value.length) return
  saveTimer = setTimeout(() => writeSavedResolutions(JSON.parse(key)), 600)
})
onBeforeUnmount(() => clearTimeout(saveTimer))

// The picture: drawn here in the browser once there is a player, redrawn when the answer changes.
const blob = ref(null)
const previewUrl = ref('')
const imageFailed = ref(false)
let drawTimer = null
let drawn = 0
watch(
  () => (player.value && result.value.items.length ? JSON.stringify(cardModel(result.value, { name: player.value.displayName })) : ''),
  (key) => {
    clearTimeout(drawTimer)
    if (!key) {
      blob.value = null
      previewUrl.value = ''
      return
    }
    drawTimer = setTimeout(async () => {
      const ask = ++drawn
      imageFailed.value = false
      try {
        const b = await drawResolutionImage(JSON.parse(key))
        if (ask !== drawn) return
        if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
        blob.value = b
        previewUrl.value = URL.createObjectURL(b)
      } catch {
        if (ask === drawn) imageFailed.value = true
      }
    }, 250)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  clearTimeout(drawTimer)
  drawn++
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

const url = computed(() => {
  const q = new URLSearchParams(query.value).toString()
  return `https://tickgains.com/resolutions${q ? `?${q}` : ''}`
})
const postText = computed(() => `${headline(result.value)}. Work out your ${year} OSRS resolutions:`)
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(postText.value)}&url=${encodeURIComponent(url.value)}`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(url.value)}&title=${encodeURIComponent(`${headline(result.value)} (my ${year} OSRS resolutions)`)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof ClipboardItem !== 'undefined'
const wrappedLink = computed(() => (player.value ? { name: 'wrapped', params: { username: player.value.username } } : { name: 'wrappedLanding' }))

async function copyLink() {
  track('resolutions_share', { method: 'link' })
  try {
    await navigator.clipboard.writeText(url.value)
    return true
  } catch {
    showToast('Could not copy. Copy the address from the bar instead.')
    return false
  }
}
async function downloadImage() {
  if (!blob.value) return false
  track('resolutions_share', { method: 'download_image' })
  const result = await saveRouteImage(blob.value, resolutionFileName(`${year} resolutions ${player.value?.displayName || ''}`), { share: false })
  if (result === 'saved') showToast('Picture saved')
  return result === 'saved'
}
async function copyImage() {
  track('resolutions_share', { method: 'copy_image' })
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': Promise.resolve(blob.value) })])
    showToast('Image copied')
    return true
  } catch {
    showToast('Your browser blocked copying here. Use Download image instead.')
    return false
  }
}
async function nativeShare() {
  track('resolutions_share', { method: 'native' })
  try {
    await navigator.share({ title: headline(result.value), text: postText.value, url: url.value })
  } catch {
    /* dismissed */
  }
}
</script>
