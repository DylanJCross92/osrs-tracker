<template>
  <div class="disc">
    <!-- Hero: pitch + stats + search + top gainer -->
    <section class="card disc-hero">
      <div class="disc-hero-main">
        <span class="disc-eyebrow"><span class="disc-live-dot" /> Live · updated {{ ago(data.generatedAt) }}</span>
        <h1>Discover <span class="home-accent">players</span></h1>
        <p class="disc-sub">Level-ups, 99s, big XP days and rising stars across every tracked OSRS player, right now.</p>

        <div v-if="players.length || hero" class="disc-stat-tiles">
          <component :is="isAdmin ? 'button' : 'div'" class="disc-stat-tile" :class="{ 'is-action': isAdmin }" :type="isAdmin ? 'button' : undefined" :aria-label="isAdmin ? 'Show the most recently tracked players' : undefined" @click="isAdmin && (recentOpen = true)">
            <span class="disc-stat-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2.2.7 3.5 2.6 3.5 5.5" /></svg></span>
            <span><b>{{ activePlayers.count.toLocaleString('en-US') }}<em class="disc-of"> / {{ (data.trackedTotal ?? hero?.trackedTotal ?? players.length).toLocaleString('en-US') }}</em></b><small>players active · {{ activePlayers.label }}</small></span>
          </component>
          <button type="button" class="disc-stat-tile is-action" aria-label="Show the XP gained on the site over the last 24 hours, 7 days and 30 days" @click="openXp">
            <span class="disc-stat-icon green"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9" /><path d="M15 6h6v6" /></svg></span>
            <span><b class="stat-gain">+{{ formatXp(totalToday || totalWeek) }}</b><small>XP {{ totalToday ? '· 24 hours' : '· 7 days' }}</small></span>
          </button>
          <CampfireTile />
        </div>

        <Teleport to="body">
          <AdminRecentPlayersModal v-if="recentOpen" @close="recentOpen = false" />
          <SiteXpModal v-if="xpOpen" :players="players" @close="xpOpen = false" />
        </Teleport>

        <div class="suggest-wrap">
        <label class="disc-search">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input v-model="query" type="search" name="osrs-player-search" placeholder="Search for a player" autocomplete="off" maxlength="12" @keydown.enter="onEnter" @focus="searchFocused = true" @blur="searchFocused = false" />
        </label>
        <RecentPlayers v-if="searchFocused && !query.trim()" @pick="(o) => { adoptFirst(o); router.push(profileLocation(o)) }" />
        <ul v-if="suggestions.length || showNewRow" class="search-suggest">
          <li v-if="suggestions.length" class="suggest-head">Tracked players</li>
          <li v-for="sg in suggestions" :key="characterKey(sg)">
            <RouterLink class="suggest-row" :to="profileLocation(sg)" @click="track('search_suggestion_selected', { source: 'discover' }); visited(sg)"><PlayerSuggestRow :player="sg" /></RouterLink>
          </li>
          <li v-if="showNewRow" class="suggest-new">
            <template v-if="addedPlayer">
              <span class="sg-avatar sg-avatar-new" aria-hidden="true">&#10003;</span>
              <span class="sg-main"><span class="sg-name">{{ addedPlayer.displayName }}</span><small class="sg-sub">Now tracking, history is importing</small></span>
              <RouterLink :to="profileTo(addedPlayer.username)" class="disc-track-btn">View profile</RouterLink>
            </template>
            <template v-else>
              <span class="sg-avatar sg-avatar-new" aria-hidden="true">+</span>
              <span class="sg-main"><span class="sg-name">{{ query.trim() }}</span><small class="sg-sub" :class="{ 'suggest-new-error': addError }">{{ addError || 'Not tracked yet. Track them to see gains and history.' }}</small></span>
              <button class="disc-track-btn" type="button" :disabled="addingPlayer" @click="trackNew">{{ addingPlayer ? 'Adding…' : 'Track' }}</button>
            </template>
          </li>
        </ul>
        </div>
        <RouterLink class="disc-wrapped" :to="{ name: 'wrappedLanding' }">Your {{ wrappedFor }} OSRS Wrapped: your year in one story <span aria-hidden="true">→</span></RouterLink>
      </div>

      <RouterLink v-if="spotlight" :to="profileTo(spotlight.p.username)" class="disc-spot">
        <span class="disc-spot-label"><span class="disc-live-dot" /> Top gainer {{ spotlight.period === 'h24' ? '· last 24 hours' : spotlight.period === 'week' ? 'this week' : 'this month' }}</span>
        <span class="disc-spot-top">
          <span class="cb-wrap"><span class="disc-spot-avatar" aria-hidden="true"><PlayerAvatar :name="spotlight.p.username" /></span><CombatBadge :level="spotlight.p.combatLevel || 0" /></span>
          <span class="disc-spot-name">{{ spotlight.p.displayName }}<PlayerBadge :label="spotlight.p.badge" :claimed="spotlight.p.claimed" /></span>
        </span>
        <span class="disc-spot-xp">+{{ spotlight.xp.toLocaleString('en-US') }} <small>XP</small></span>
        <span v-if="spotlight.topSkills.length" class="disc-spot-skills">
          <span v-for="s in spotlight.topSkills" :key="s.skill" class="disc-spot-chip"><img :src="skillIconSrc(s.skill)" alt="" width="18" height="18" />{{ s.skill }} <b>+{{ formatXp(s.xp) }}</b></span>
        </span>
        <span v-if="tenure" class="disc-spot-tenure" aria-label="How long they have been top gainer">
          <span v-if="tenure.tenure"><b>{{ tenure.tenure.display }}</b><small>{{ tenure.tenure.label }} at the top</small></span>
          <span v-if="!tenure.tenure || tenure.days > (tenure.tenure.unit === 'days' ? tenure.tenure.value : 1)"><b>{{ tenure.days.toLocaleString('en-US') }}</b><small>{{ tenure.days === 1 ? 'day' : 'days' }} as top gainer</small></span>
          <span v-if="tenure.bestXp > 0"><b>+{{ formatXp(tenure.bestXp) }}</b><small>best day</small></span>
        </span>
        <span class="disc-spot-cta">View profile →</span>
      </RouterLink>
    </section>

    <p v-if="error" class="card empty-hint">{{ error }}</p>

    <template v-else>
    <!-- The activity and the leaderboard each show as soon as their own data is in; the rest waits for the players -->
    <div class="disc-grid">
      <!-- Live activity -->
      <PageSkeleton v-if="!feedReady" kind="discover-feed" />
      <section v-else id="live-activity" class="card disc-feed">
        <div class="disc-head">
          <h2 class="sec-title"><span class="disc-live-dot" /> Live activity</h2>
          <span class="disc-updated">updated {{ ago(data.generatedAt) }}</span>
        </div>
        <div class="range-tabs disc-chips">
          <button v-for="f in feedFilters" :key="f.key" :class="{ active: feedFilter === f.key }" @click="feedFilter = f.key">{{ f.label }}</button>
        </div>
        <!-- Left out when empty: the list fills the card's height, which would push the note below out of sight. -->
        <ul v-if="events.length" class="disc-events">
          <li v-for="(g, i) in visibleEvents" :key="g.key" :class="['disc-event', `kind-${g.kind}`, { 'is-new': g.events.some((x) => newIds.has(x.id)), 'is-group': !g.single }]" :style="{ '--i': i }">
            <RouterLink :to="profileTo(g.username)">
              <span class="disc-event-icon">
                <img v-if="g.levels[0]?.skill || g.single?.skill" :src="skillIconSrc(g.levels[0]?.skill || g.single.skill)" :alt="g.levels[0]?.skill || g.single.skill" width="24" height="24" />
                <span v-else-if="g.kind === 'gain'" class="disc-glyph">▲</span>
                <span v-else class="disc-glyph">★</span>
                <i v-if="!g.single" class="disc-event-more" :title="`${g.events.length} things in one update`">{{ g.events.length }}</i>
              </span>
              <span class="disc-event-text">
                <b>{{ g.displayName }}</b>
                <!-- One thing changed: said in full -->
                <template v-if="g.single">
                  <template v-if="g.single.kind === 'max'"> hit <em class="gold">level 99 {{ g.single.skill }}</em></template>
                  <template v-else-if="g.single.kind === 'levelup'"> reached <em>{{ g.single.skill }} level {{ g.single.to }}</em><small v-if="g.single.to - g.single.from > 1"> (+{{ g.single.to - g.single.from }} levels)</small><small v-if="g.single.days"> since the last update {{ g.single.days }} days ago</small></template>
                  <template v-else-if="g.single.kind === 'gain'"> gained <em class="stat-gain">+{{ formatXp(g.single.xp) }} XP</em><small v-if="g.single.days"> since the last update {{ g.single.days }} days ago</small></template>
                  <template v-else> unlocked <em class="gold">{{ g.single.title }}</em></template>
                </template>
                <!-- Several things in one update: one line, with the levels listed under it -->
                <template v-else>
                  <template v-if="g.levels.length">{{ g.maxes.length && g.maxes.length === g.levels.length ? ' hit ' : ' reached ' }}<em :class="{ gold: g.maxes.length }">{{ groupLevelsText(g) }}</em></template>
                  <template v-if="g.gain"><template v-if="g.levels.length"> and</template> gained <em class="stat-gain">+{{ formatXp(g.gain.xp) }} XP</em></template>
                  <template v-if="g.milestones.length"><template v-if="g.levels.length || g.gain"> and</template> unlocked <em class="gold">{{ g.milestones.length === 1 ? g.milestones[0].title : `${g.milestones.length} milestones` }}</em></template>
                  <small v-if="g.days"> since the last update {{ g.days }} days ago</small>
                  <small v-if="g.levels.length > 1" class="disc-event-list">{{ groupLevelList(g) }}</small>
                </template>
              </span>
              <CheerPill v-if="g.cheer" :player-id="g.cheer.playerId" :skill="g.cheer.skill || ''" :type="g.cheer.cheer.type" :value="g.cheer.cheer.value" :count="g.cheer.cheer.count || 0" />
              <span class="disc-event-time">{{ ago(g.at) }}</span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="!events.length" class="empty-hint">Nothing in the last 7 days for this filter, check back soon.</p>
      </section>

      <!-- Leaderboard -->
      <PageSkeleton v-if="loading" kind="discover-board" />
      <section v-else id="leaderboard" class="card disc-board">
        <div class="disc-head"><h2 class="sec-title">Leaderboard</h2><RouterLink class="disc-more" :to="{ name: 'leaderboard', query: { mode: 'gains', period, skill } }">Full leaderboard &rarr;</RouterLink></div>
        <div class="range-tabs disc-chips">
          <button v-for="p in periods" :key="p.key" :class="{ active: period === p.key }" @click="period = p.key">{{ p.label }}</button>
        </div>
        <label class="period-select disc-skill-select">
          <span class="period-select-label">XP gained in</span>
          <select v-model="skill">
            <option value="Overall">Overall</option>
            <option v-for="s in SKILL_NAMES" :key="s" :value="s">{{ s }}</option>
          </select>
        </label>
        <p v-if="!skillReady(skill)" class="empty-hint">Loading {{ skill }}…</p>
        <ol v-else class="disc-board-list">
          <li v-for="(r, i) in board" :key="r.p.id + skill + period" :style="{ '--i': i }">
            <RouterLink :to="profileTo(r.p.username)">
              <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
              <span class="disc-board-main">
                <span class="disc-board-name">{{ r.p.displayName }}<PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" /></span>
                <span class="disc-bar"><span :style="{ width: `${(r.xp / boardMax) * 100}%` }" /></span>
              </span>
              <span class="disc-board-xp" :class="{ dim: !r.xp }">{{ r.xp ? `+${formatXp(r.xp)}` : '-' }}</span>
            </RouterLink>
          </li>
        </ol>
        <p v-if="skillReady(skill) && board.length && !board[0].xp" class="empty-hint">Nobody has gained {{ skill === 'Overall' ? '' : skill + ' ' }}XP {{ periodWord }} yet.</p>
      </section>
    </div>

    <template v-if="!loading">
    <!-- Trending + Most improved -->
    <div class="disc-two">
      <section class="card">
        <div class="disc-head"><h2 class="sec-title">Trending players</h2><span class="disc-updated">updated {{ ago(insights.computedAt) }}</span></div>
        <ol v-if="trendingList.length" class="disc-rank-list">
          <li v-for="(t, i) in trendingList" :key="t.id"><RouterLink :to="profileTo(t.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main"><span class="disc-board-name">{{ t.displayName }}<PlayerBadge :label="t.badge" :claimed="t.claimed" /></span><small>{{ t.reason }}</small></span>
          </RouterLink></li>
        </ol>
        <p v-else class="empty-hint">Nothing is trending yet, players show up here with fresh gains or milestones.</p>
      </section>

      <section class="card">
        <div class="disc-head"><h2 class="sec-title">Most improved</h2><span class="disc-updated">vs. previous 4-week average</span></div>
        <ol v-if="improvedList.length" class="disc-rank-list">
          <li v-for="(t, i) in improvedList" :key="t.id"><RouterLink :to="profileTo(t.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main"><span class="disc-board-name">{{ t.displayName }}<PlayerBadge :label="t.badge" :claimed="t.claimed" /></span><small>+{{ formatXp(t.currentWeek) }} in the last 7 days vs. {{ formatXp(t.previousAvg) }} usual</small></span>
            <span class="disc-board-xp">+{{ t.pct }}%</span>
          </RouterLink></li>
        </ol>
        <div v-if="improvedList.length < 3" class="disc-info">
          <b>How "Most improved" works</b>
          <p>
            It compares the last 7 days with each player's previous four-week weekly average, so a player needs about five weeks of tracking history.
            Right now <b>{{ insights.improvedMeta?.withHistory ?? 0 }} of {{ insights.improvedMeta?.total ?? players.length }}</b> tracked players have that much.
          </p>
          <p>To qualify: at least {{ formatXp(insights.improvedMeta?.minWeek || 250000) }} XP in the last 7 days, a usual week of {{ formatXp(insights.improvedMeta?.minUsual || 25000) }}+, and {{ insights.improvedMeta?.minPct || 25 }}% or more above it.</p>
        </div>
      </section>
    </div>

    <!-- Featured: weekly spotlight + players near milestones -->
    <div class="disc-featured">
      <section class="card disc-spotlight-card">
        <div class="disc-head">
          <h2 class="sec-title">Player spotlight</h2>
          <span class="disc-updated">today and this week</span>
        </div>
        <div class="disc-spotlights">
          <RouterLink v-for="sp in spotlights" :key="sp.period" :to="profileTo(sp.p.username)" class="disc-spotlight">
            <span class="disc-spotlight-reason">{{ sp.label }}</span>
            <span class="disc-spotlight-name"><span class="cb-wrap"><span class="disc-spotlight-avatar" aria-hidden="true"><PlayerAvatar :name="sp.p.username" /></span><CombatBadge :level="sp.p.combatLevel || 0" size="sm" /></span>{{ sp.p.displayName }}<PlayerBadge :label="sp.p.badge" :claimed="sp.p.claimed" /></span>
            <span class="disc-spotlight-headline">
              +{{ sp.xp.toLocaleString('en-US') }} XP {{ sp.period === 'day' ? 'today' : 'this week' }}
            </span>
            <span class="disc-spotlight-stats">
              <span v-if="sp.topSkill"><small>Top skill</small><b>{{ sp.topSkill }} (+{{ formatXp(sp.topSkillXp) }})</b></span>
              <span><small>Overall</small><b>{{ sp.p.overallLevel?.toLocaleString('en-US') ?? '-' }}</b></span>
            </span>
          </RouterLink>
          <p v-if="!spotlights.length" class="empty-hint">Spotlights appear once someone has gained XP.</p>
        </div>
      </section>

      <section class="card disc-near">
        <div class="disc-head">
          <h2 class="sec-title">Closing in on a milestone</h2>
          <button v-if="nearAll.length > 5" class="btn-text" @click="nearOpen = !nearOpen">{{ nearOpen ? 'Show less' : `View all (${nearAll.length})` }}</button>
        </div>
        <ul v-if="nearList.length" class="disc-near-list">
          <li v-for="n in nearList" :key="n.id + n.milestone + n.skill">
            <RouterLink :to="profileTo(n.username)">
              <span class="disc-near-avatar" aria-hidden="true"><PlayerAvatar :name="n.username" /></span>
              <span class="disc-near-main">
                <span class="disc-near-top"><b>{{ n.displayName }}</b><span>{{ n.milestone }}<template v-if="n.skill"> · {{ n.skill }}</template></span></span>
                <span class="disc-bar gold"><span :style="{ width: `${n.progress}%` }" /></span>
                <small>{{ n.progress }}% · {{ n.remainingXp != null ? `${formatXp(n.remainingXp)} XP to go` : `${n.remainingLevels} levels to go` }}</small>
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="empty-hint">Nobody is within reach of a milestone yet, as players level up, the closest ones show here.</p>
      </section>
    </div>

    <!-- Explore by skill -->
    <section class="card disc-explore">
      <div class="disc-head"><h2 class="sec-title">Explore by skill</h2></div>
      <div class="disc-explore-controls">
        <label class="period-select"><span class="period-select-label">Skill</span>
          <select v-model="exSkill"><option v-for="s in SKILL_NAMES" :key="s" :value="s">{{ s }}</option></select>
        </label>
        <div class="range-tabs">
          <button v-for="p in periods" :key="p.key" :class="{ active: exPeriod === p.key }" @click="exPeriod = p.key">{{ p.label }}</button>
        </div>
        <label class="period-select"><span class="period-select-label">Sort</span>
          <select v-model="exSort">
            <option value="gained">XP gained</option>
            <option value="total">Total XP</option>
            <option value="milestone">Closest milestone</option>
            <option value="n99">Closest to 99</option>
          </select>
        </label>
      </div>
      <p v-if="!skillReady(exSkill)" class="empty-hint">Loading {{ exSkill }}…</p>
      <ol v-else-if="exRows.length" class="disc-board-list">
        <li v-for="(r, i) in exRows" :key="r.p.id + exSkill" :style="{ '--i': i }">
          <RouterLink :to="profileTo(r.p.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main">
              <span class="disc-board-name"><span class="disc-board-avatar" aria-hidden="true"><PlayerAvatar :name="r.p.username" /></span>{{ r.p.displayName }}<PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" /></span>
              <span class="disc-bar gold"><span :style="{ width: `${r.progress}%` }" /></span>
              <small class="disc-explore-meta">Level {{ r.level }} · {{ formatXp(r.xp) }} XP · next: {{ r.nextLabel }} ({{ r.progress }}%)</small>
            </span>
            <span class="disc-board-xp" :class="{ dim: !r.gained }">{{ r.gained ? `+${formatXp(r.gained)}` : '-' }}</span>
          </RouterLink>
        </li>
      </ol>
      <p v-else class="empty-hint">No tracked players have {{ exSkill }} data yet.</p>
      <div v-if="skillAchievements.length" class="disc-skill-ach">
        <h3 class="sec-title">Recent {{ exSkill }} achievements</h3>
        <ul class="disc-ach-list compact">
          <li v-for="a in skillAchievements" :key="a.key"><RouterLink :to="profileTo(a.username)"><b>{{ a.displayName }}</b> {{ a.title }} <small>{{ achievedWhen(a) }}</small></RouterLink></li>
        </ul>
      </div>
    </section>

    <!-- Recent achievements -->
    <section class="card disc-achievements">
      <div class="disc-head">
        <h2 class="sec-title">Recent achievements</h2>
        <span class="disc-updated">as detected by TickGains</span>
      </div>
      <ul v-if="achievements.length" class="disc-ach-list">
        <li v-for="a in achievements.slice(0, achShown)" :key="a.key">
          <RouterLink :to="profileTo(a.username)">
            <span class="disc-event-icon"><img v-if="a.skill" :src="skillIconSrc(a.skill)" :alt="a.skill" width="24" height="24" /><span v-else class="disc-glyph">★</span></span>
            <span class="disc-event-text"><b>{{ a.displayName }}</b> <em class="gold">{{ a.title }}</em><small>{{ a.description }}</small></span>
            <span class="disc-event-time">{{ achievedWhen(a) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="empty-hint">No major achievements detected yet, 99s, 100M+ XP and big total-level milestones land here.</p>
      <div v-if="achievements.length > ACH_STEP" class="disc-more">
        <button v-if="achievements.length > achShown" class="disc-more-btn" type="button" @click="achShown += ACH_STEP">
          Show {{ Math.min(ACH_STEP, achievements.length - achShown) }} more
          <small>{{ achievements.length - achShown }} left</small>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <button v-else class="disc-more-btn" type="button" @click="achShown = ACH_STEP">
          Show fewer
          <svg class="up" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <p class="profile-note">"Detected" is when TickGains first saw the achievement in a saved snapshot. Only achievements TickGains saw happen are listed, not ones already there when a player was first tracked.</p>
    </section>

    <!-- Curated rails -->
    <section v-for="rail in rails" v-show="data[rail.key]?.length" :key="rail.key" class="disc-rail-section">
      <h2 class="sec-title">{{ rail.title }}</h2>
      <div v-auto-scroll class="disc-rail">
        <div class="disc-rail-track">
          <div class="disc-rail-list">
        <RouterLink v-for="p in data[rail.key]" :key="`a${p.id}`" :to="profileTo(p.username)" class="card discover-card">
          <span class="discover-card-name">{{ p.displayName }}<PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
          <span class="discover-card-stats">
            <span><OverallLevel :level="p.overallLevel" /></span>
            <span>{{ formatXp(p.overallXp) }} XP</span>
            <span v-if="p.overallRank > 0">Rank {{ p.overallRank.toLocaleString('en-US') }}</span>
          </span>
          <span v-if="p.featured" :class="['discover-card-featured', p.featured.kind === 'gain' ? '' : 'neutral']">
            <img v-if="p.featured.skill" :src="skillIconSrc(p.featured.skill)" :alt="p.featured.skill" width="16" height="16" />
            {{ p.featured.text }}
          </span>
          <span v-if="p.trackedAt" class="discover-card-tracked">{{ trackedLabel(p.trackedAt) }}</span>
        </RouterLink>
          </div>
          <!-- Second copy makes the slow scroll loop seamlessly. -->
          <div class="disc-rail-list" aria-hidden="true">
        <RouterLink v-for="p in data[rail.key]" :key="`b${p.id}`" :to="profileTo(p.username)" class="card discover-card" tabindex="-1">
          <span class="discover-card-name">{{ p.displayName }}<PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
          <span class="discover-card-stats">
            <span><OverallLevel :level="p.overallLevel" /></span>
            <span>{{ formatXp(p.overallXp) }} XP</span>
            <span v-if="p.overallRank > 0">Rank {{ p.overallRank.toLocaleString('en-US') }}</span>
          </span>
          <span v-if="p.featured" :class="['discover-card-featured', p.featured.kind === 'gain' ? '' : 'neutral']">
            <img v-if="p.featured.skill" :src="skillIconSrc(p.featured.skill)" :alt="p.featured.skill" width="16" height="16" />
            {{ p.featured.text }}
          </span>
          <span v-if="p.trackedAt" class="discover-card-tracked">{{ trackedLabel(p.trackedAt) }}</span>
        </RouterLink>
          </div>
        </div>
      </div>
    </section>
    </template>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/discover.css'
import CampfireTile from '@/components/campfires/CampfireTile.vue'
import AdminRecentPlayersModal from '@/components/admin/AdminRecentPlayersModal.vue'
import SiteXpModal from '@/components/SiteXpModal.vue'
import { useAuth } from '@/composables/useAuth'
import PageSkeleton from '@/components/PageSkeleton.vue'
import CombatBadge from '@/components/CombatBadge.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import OverallLevel from '@/components/OverallLevel.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useLivePoll } from '@/composables/useLivePoll'
import { useDiscoverSkills } from '@/composables/useDiscoverSkills'
import { groupActivity } from '@/utils/activityGroups'
import { useRouter } from 'vue-router'
import PlayerBadge from '@/components/PlayerBadge.vue'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import RecentPlayers from '@/components/RecentPlayers.vue'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import CheerPill from '@/components/CheerPill.vue'
import { playersApi } from '@/api/players'
import { ApiError } from '@/api/client'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { setPageMeta } from '@/utils/pageMeta'
import { skillIconSrc, formatXp, SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'
import { wrappedSeason } from '@/utils/wrapped'
import { characterKey, profileLocation } from '@/utils/characters'

setPageMeta({
  title: 'Discover OSRS Players',
  description: 'Live OSRS activity: recent level-ups and 99s, top XP gainers today, this week and this month, and players closing in on max.',
  path: '/discover',
})

const router = useRouter()
const wrappedFor = wrappedSeason().year
const { adoptFirst } = useMyPlayer()
// Looking someone up here also records them in the recents and, the first time, makes them your player.
const visited = (p) => {
  recordRecent(p)
  adoptFirst(p)
}
const store = usePlayersStore()
const { showToast } = useToast()
const data = ref({ players: [], activity: [] })
// `loading` is the player list (the leaderboard and what is below it); the top numbers and the activity arrive on their own, usually sooner.
const loading = ref(true)
const feedReady = ref(false)
const hero = ref(null)
const error = ref('')

// Per-skill figures are fetched for the skills on screen (see useDiscoverSkills).
const { players, ready: skillReady, need: needSkill, refresh: refreshSkills, seed: seedSkill } = useDiscoverSkills(data)
const events = computed(() => {
  const list = data.value.activity || []
  const f = feedFilter.value
  if (f === 'levels') return list.filter((e) => e.kind === 'levelup' || e.kind === 'max')
  const kind = { 99: 'max', xp: 'gain', milestones: 'milestone' }[f]
  // A rarer kind can have little or nothing among the newest, so its filter looks further back too.
  return kind ? [...list, ...(data.value.olderActivity || [])].filter((e) => e.kind === kind) : list
})
const profileTo = (username) => ({ name: 'playerDetail', params: { username } })

// --- live refresh: the activity every 30 seconds, everything else every few minutes, and keep relative times ticking ---
const now = ref(Date.now())
const newIds = ref(new Set())
let seenIds = null
let tickTimer = null
const FULL_EVERY_MS = 5 * 60_000
let fullAt = 0
function noteNew(activity) {
  const ids = new Set((activity || []).map((e) => e.id))
  if (seenIds) newIds.value = new Set([...ids].filter((id) => !seenIds.has(id)))
  seenIds = ids
}
async function load(initial = false) {
  try {
    // The first time it also brings the skill "Explore by skill" starts on.
    const fresh = await playersApi.discover('main', { withTop: initial })
    // The activity that came first has already set what counts as new.
    if (!(initial && seenIds)) noteNew(fresh.activity)
    seedSkill(fresh.topSkill)
    data.value = fresh
    feedReady.value = true
    fullAt = Date.now()
    error.value = ''
    if (!initial) refreshSkills([skill.value, exSkill.value])
  } catch {
    if (initial) error.value = 'Could not load discovery right now.'
  } finally {
    loading.value = false
  }
}
async function loadFeed() {
  try {
    const feed = await playersApi.discoverFeed()
    noteNew(feed.activity)
    data.value = { ...data.value, ...feed }
    // A skill that could not be fetched is tried again.
    needSkill(skill.value)
    needSkill(exSkill.value)
  } catch {
    /* the next one will do */
  }
}
// The first look asks for the top numbers, the activity and the players at once, and each shows when it arrives.
function loadEarly() {
  playersApi.discoverHero().then((h) => (hero.value ||= h), () => {})
  playersApi.discoverFeed().then(
    (feed) => {
      if (!loading.value) return
      noteNew(feed.activity)
      data.value = { ...data.value, ...feed }
      feedReady.value = true
    },
    () => {},
  )
}
onMounted(() => {
  loadEarly()
  load(true)
  tickTimer = setInterval(() => (now.value = Date.now()), 30_000)
})
// While the tab is in view (and when it comes back into view): the live activity, and now and then everything.
useLivePoll(() => (Date.now() - fullAt < FULL_EVERY_MS ? loadFeed() : load()), 30_000)
onBeforeUnmount(() => clearInterval(tickTimer))
const ago = (iso) => {
  void now.value // re-evaluate as time passes
  return iso ? formatRelative(iso) : ''
}

// --- activity feed ---
const feedFilters = [
  { key: 'all', label: 'All' },
  { key: 'levels', label: 'Level-ups' },
  { key: '99', label: '99s' },
  { key: 'xp', label: 'Big gains' },
  { key: 'milestones', label: 'Milestones' },
]
const feedFilter = ref('all')
const shownEvents = ref(12)
watch(feedFilter, () => (shownEvents.value = 12))
// One line per player per update (see utils/activityGroups.js)
const visibleEvents = computed(() => groupActivity(events.value))
// The words for the levels in a grouped line: "Magic level 45" for one, "5 new levels" for several, "level 99 Magic" for a single 99.
const groupLevelsText = (g) => {
  if (g.levels.length === 1) return g.maxes.length ? `level 99 ${g.levels[0].skill}` : `${g.levels[0].skill} level ${g.levels[0].to}`
  if (g.maxes.length === g.levels.length) return `level 99 in ${g.maxes.length} skills`
  const plural = `${g.totalLevels} new levels in ${g.levels.length} skills`
  // A 99 among the others is worth saying
  return g.maxes.length ? `${plural}, including level 99 ${g.maxes[0].skill}${g.maxes.length > 1 ? ` and ${g.maxes.length - 1} more` : ''}` : plural
}
const groupLevelList = (g) => {
  const shown = g.levels.slice(0, 6).map((e) => `${e.skill} ${e.to}`)
  return shown.join(' · ') + (g.levels.length > 6 ? ` · +${g.levels.length - 6} more` : '')
}

// --- leaderboard (period + skill) ---
const periods = [
  { key: 'day', label: 'Today' },
  { key: 'week', label: '7 days' },
  { key: 'month', label: '30 days' },
]
const period = ref('day')
const skill = ref('Overall')
let periodAutoPicked = false
// If nobody has gained anything yet today, start on the 7-day view instead of an empty board.
watch(players, (list) => {
  if (!periodAutoPicked && list.length) {
    periodAutoPicked = true
    if (!list.some((p) => p.gains?.day?.xp > 0)) period.value = 'week'
  }
})
const periodWord = computed(() => ({ day: 'today', week: 'this week', month: 'this month' })[period.value])
// Gainers first, then everyone else dimmed, the board always fills out instead of leaving a gap.
const board = computed(() =>
  players.value
    .map((p) => ({ p, xp: skill.value === 'Overall' ? p.gains?.[period.value]?.xp || 0 : p.skillGains?.[period.value]?.[skill.value] || 0 }))
    .sort((a, b) => b.xp - a.xp || (b.p.overallXp || 0) - (a.p.overallXp || 0))
    .slice(0, 10),
)
const boardMax = computed(() => Math.max(board.value[0]?.xp || 0, 1))
watch([period, skill], () => track('discover_leaderboard', { period: period.value, skill: skill.value }))
watch(skill, (s) => needSkill(s))

// --- hero ---
// Admins can open the player count and the XP total for more detail.
const { isAdmin } = useAuth()
const recentOpen = ref(false)
const xpOpen = ref(false)
// The hero numbers are for the last 24 hours (a rolling window), so they do not start over at 6 AM.
// Until the players are in, these come from the small top-of-page request.
const totalToday = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.h24?.xp || 0, 0), 0) : hero.value?.totalToday || 0))
const totalWeek = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.week?.xp || 0, 0), 0) : hero.value?.totalWeek || 0))
// The XP breakdown reads every player, so it opens once they are in.
function openXp() {
  if (!players.value.length) return
  xpOpen.value = true
  track('discover_xp_total_open')
}
// Players who gained XP: in the last 24 hours, or over 7 days on a quiet day (like the XP tile).
const activePlayers = computed(() => {
  if (!players.value.length) return hero.value?.active || { count: 0, label: '24 hours' }
  const day = players.value.filter((p) => p.gains?.h24?.xp > 0).length
  if (day) return { count: day, label: '24 hours' }
  return { count: players.value.filter((p) => p.gains?.week?.xp > 0).length, label: '7 days' }
})
// Two spotlights: highest XP gain today and highest XP gain this week.
const spotlights = computed(() =>
  [
    { period: 'day', label: 'Highest daily XP gain' },
    { period: 'week', label: 'Highest weekly XP gain' },
  ]
    .map(({ period, label }) => {
      const top = [...players.value].filter((p) => p.gains?.[period]?.xp > 0).sort((a, b) => b.gains[period].xp - a.gains[period].xp)[0]
      return top ? { period, label, p: top, xp: top.gains[period].xp, topSkill: top.gains[period].topSkill, topSkillXp: top.gains[period].topSkillXp } : null
    })
    .filter(Boolean),
)
const spotlight = computed(() => {
  if (!players.value.length) return hero.value?.spotlight ? { ...hero.value.spotlight } : null
  for (const key of ['h24', 'week', 'month']) {
    const top = [...players.value].filter((p) => p.gains?.[key]?.xp > 0).sort((a, b) => b.gains[key].xp - a.gains[key].xp)[0]
    if (top) return { p: top, period: key, xp: top.gains[key].xp, topSkill: top.gains[key].topSkill, topSkillXp: top.gains[key].topSkillXp, topSkills: top.gains[key].topSkills || [] }
  }
  return null
})

// The hero player's record as top gainer (days won, best day, and how long they have led today's board when they do).
const tenure = computed(() => {
  const t = data.value.topGainer ?? hero.value?.topGainer
  return spotlight.value?.period === 'h24' && t && t.username === spotlight.value.p.username ? t : null
})

// --- search ---
const query = ref('')
const searchFocused = ref(false)
const suggestions = ref([])
const searched = ref(false)
let searchTimer = null
let typedTracked = false
watch(query, (q) => {
  clearTimeout(searchTimer)
  searched.value = false
  const term = q.trim()
  if (term && !typedTracked) {
    typedTracked = true
    track('search_started', { source: 'discover' })
  }
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  searchTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if (query.value.trim() === term) {
        suggestions.value = rows
        track('player_search', { player: term, source: 'discover', username_length: term.length, matches: rows.length })
      }
    } catch {
      suggestions.value = []
    } finally {
      searched.value = true
    }
  }, 250)
})
const addingPlayer = ref(false)
const addedPlayer = ref(null)
const addError = ref('')
const validName = computed(() => /^[A-Za-z0-9 _-]{1,12}$/.test(query.value.trim()))
watch(query, () => {
  addedPlayer.value = null
  addError.value = ''
})
const exactMatch = computed(() => {
  const q = query.value.trim().toLowerCase()
  return suggestions.value.find((s) => s.displayName.toLowerCase() === q || s.username.toLowerCase() === q) || null
})
// The typed name, offered for tracking right in the dropdown unless it is already tracked.
const showNewRow = computed(() => !!addedPlayer.value || (query.value.trim().length >= 2 && validName.value && searched.value && !exactMatch.value))
function onEnter() {
  if (exactMatch.value) {
    visited(exactMatch.value)
    return router.push(profileTo(exactMatch.value.username))
  }
  if (addedPlayer.value) return router.push(profileTo(addedPlayer.value.username))
  if (validName.value && !addingPlayer.value) trackNew()
  else if (suggestions.value[0]) goFirst()
}
// Adds a name that isn't tracked yet (same call the homepage uses), then opens the new profile.
async function trackNew() {
  const name = query.value.trim()
  if (!validName.value || addingPlayer.value) return
  addingPlayer.value = true
  addError.value = ''
  track('player_search', { player: name, source: 'discover', username_length: name.length })
  try {
    await store.addPlayer(name)
    const found = store.players.find((p) => p.username.toLowerCase() === name.toLowerCase())
    addedPlayer.value = { username: found?.username || name, displayName: found?.displayName || name }
    visited(addedPlayer.value)
    track('player_added', { source: 'discover', is_new_player: true, player: name, player_name: name })
    showToast(`Now tracking ${addedPlayer.value.displayName}, checking Wise Old Man for history in the background.`)
    router.push(profileTo(addedPlayer.value.username))
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      await store.loadPlayer(name).catch(() => {})
      const found = store.players.find((p) => p.username.toLowerCase() === name.toLowerCase())
      addedPlayer.value = { username: found?.username || name, displayName: found?.displayName || name }
      visited(addedPlayer.value)
      router.push(profileTo(addedPlayer.value.username))
    } else {
      addError.value = err instanceof ApiError ? err.message : 'Could not add that player.'
      track('player_search_result', { source: 'discover', result: 'error', status: err instanceof ApiError ? err.status : 0 })
    }
  } finally {
    addingPlayer.value = false
  }
}
function goFirst() {
  if (suggestions.value[0]) visited(suggestions.value[0])
  if (suggestions.value[0]) router.push(profileTo(suggestions.value[0].username))
}


// --- insights (cached server-side; see discoverInsights.service.js) ---
const insights = computed(() => data.value.insights || {})
const shortDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const fullDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const achievedWhen = (a) => `detected ${fullDate(a.detectedAt)}`
const achievements = computed(() => insights.value.achievements || [])
const ACH_STEP = 6
const achShown = ref(ACH_STEP)

// Don't repeat the weekly spotlight player in neighbouring sections when there are alternatives.
const spotId = computed(() => insights.value.spotlight?.id)
const without = (list, min) => {
  const filtered = list.filter((x) => x.id !== spotId.value)
  return filtered.length >= min ? filtered : list
}
const nearAll = computed(() => without(insights.value.nearMilestones || [], 5))
const nearOpen = ref(false)
const nearList = computed(() => (nearOpen.value ? nearAll.value : nearAll.value.slice(0, 5)))
const trendingList = computed(() => without(insights.value.trending || [], 3))
const improvedList = computed(() => insights.value.improved || [])

// --- explore by skill ---
const exSkill = ref('Agility')
const exPeriod = ref('week')
const exSort = ref('gained')
let exAutoPicked = false
watch(players, (list) => {
  if (exAutoPicked || !list.length) return
  exAutoPicked = true
  // Start on whichever skill saw the most XP this week.
  if (data.value.topSkillWeek) exSkill.value = data.value.topSkillWeek
  needSkill(exSkill.value)
})
watch(exSkill, (s) => needSkill(s))
const SKILL_XP_STEPS = [10_000_000, 50_000_000, 100_000_000, 200_000_000]
const XP99 = xpAtLevel(99)
const XP90 = xpAtLevel(90)
function nextMilestone(level, xp) {
  const steps = [
    { label: 'Level 90', xp: XP90 },
    { label: 'Level 99', xp: XP99 },
    ...SKILL_XP_STEPS.map((x) => ({ label: `${formatXp(x)} XP`, xp: x })),
  ].filter((s) => xp < s.xp)
  const next = steps[0]
  return next ? { label: next.label, progress: Math.min(Math.round((xp / next.xp) * 1000) / 10, 99.9) } : { label: 'Maxed', progress: 100 }
}
const exRows = computed(() => {
  const rows = players.value
    .map((p) => {
      const sk = p.skillLevels?.[exSkill.value]
      if (!sk) return null
      const next = nextMilestone(sk.level, sk.xp)
      const to99 = sk.level >= 99 ? 100 : Math.round((sk.xp / XP99) * 1000) / 10
      return { p, level: sk.level, xp: sk.xp, gained: p.skillGains?.[exPeriod.value]?.[exSkill.value] || 0, nextLabel: next.label, progress: exSort.value === 'n99' ? to99 : next.progress, to99 }
    })
    .filter(Boolean)
  if (exSort.value === 'gained') rows.sort((a, b) => b.gained - a.gained || b.xp - a.xp)
  else if (exSort.value === 'total') rows.sort((a, b) => b.xp - a.xp)
  else if (exSort.value === 'n99') return rows.filter((r) => r.level < 99).sort((a, b) => b.to99 - a.to99).slice(0, 10).map((r) => ({ ...r, nextLabel: 'Level 99' }))
  else rows.sort((a, b) => b.progress - a.progress)
  return rows.slice(0, 10)
})
const skillAchievements = computed(() => achievements.value.filter((a) => a.skill === exSkill.value).slice(0, 3))
watch([exSkill, exPeriod, exSort], () => track('discover_explore', { skill: exSkill.value, period: exPeriod.value, sort: exSort.value }))

// "Tracked 6d ago" for the first week, then "Tracked since January 5th".
const trackedLabel = (iso) => {
  const rel = formatRelative(iso)
  if (rel === 'Just now') return 'Started tracking just now'
  return /^\d+[mhd]$/.test(rel) ? `Started tracking ${rel} ago` : `Tracked since ${rel}`
}
const rails = [{ key: 'recentlyTracked', title: 'Recently tracked' }]

// Slow auto-scroll that still scrolls by hand: a rAF loop nudges scrollLeft,
// pauses while the pointer is over the rail or for a few seconds after any
// manual scroll/touch, and wraps at the halfway point (the content is doubled).
const vAutoScroll = {
  mounted(el) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const SPEED = 18 // px per second
    let pos = el.scrollLeft
    let last = 0
    let pausedUntil = 0
    let hovering = false
    let raf = 0
    const pause = (ms = 3000) => (pausedUntil = performance.now() + ms)
    const half = () => el.scrollWidth / 2
    const tick = (t) => {
      const dt = last ? Math.min(t - last, 250) : 0
      last = t
      // The user moved it (wheel, drag, trackpad, touch): adopt their position.
      if (Math.abs(el.scrollLeft - pos) > 1.5) {
        pos = el.scrollLeft
        pause()
      }
      if (!hovering && t > pausedUntil && !document.hidden) {
        pos += (SPEED * dt) / 1000
        if (pos >= half()) pos -= half()
        el.scrollLeft = pos
      }
      raf = requestAnimationFrame(tick)
    }
    // Scrolling back past the start jumps to the matching spot in the second copy.
    el.addEventListener('scroll', () => {
      if (el.scrollLeft <= 0 && half() > 0 && pausedUntil > performance.now()) {
        el.scrollLeft = half() - 1
        pos = el.scrollLeft
      }
    })
    el.addEventListener('mouseenter', () => (hovering = true))
    el.addEventListener('mouseleave', () => {
      hovering = false
      pause(1500)
    })
    el.addEventListener('touchstart', () => pause(5000), { passive: true })
    el.addEventListener('wheel', () => pause(), { passive: true })
    el._stopAutoScroll = () => cancelAnimationFrame(raf)
    raf = requestAnimationFrame(tick)
  },
  unmounted(el) {
    el._stopAutoScroll?.()
  },
}
</script>
