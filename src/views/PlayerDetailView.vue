<template>
  <ClaimTempBanner v-if="player && claim?.provisionalUntil" :username="player.username" :display-name="player.displayName" :code="claim.code" :provisional-until="claim.provisionalUntil" :contact="claim.contact" :last-ping-at="claim.lastPingAt" :unread="claim.unread || 0" />
  <header class="ph">
    <div class="ph-bar">
      <div class="ph-actions">
          <button
            v-if="player?.womImportStatus === 'none'"
            class="btn btn-ghost ph-history"
            :disabled="checkingWomHistory"
            @click="checkWomHistory"
          >
            {{ checkingWomHistory ? 'Checking…' : 'Check for Historical' }}
          </button>
          <RouterLink v-if="player" class="btn btn-ghost" :to="compareLink" @click="track('compare_open', { source: 'profile' })">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4" /></svg>
            Compare
          </RouterLink>
          <button v-if="player && isProfileOwner" class="btn btn-ghost" type="button" @click="customizeOpen = true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>
            Customize
          </button>
          <span v-if="player && canDress" class="ph-theme-slot">
            <button class="btn btn-ghost ph-theme" type="button" :aria-expanded="themeOpen" :title="themeMode === 'try' ? 'Try themes on this profile' : ''" @click="openThemes()">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 100 18c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.3-1.5-1.3-2.7 0-.9.8-1.6 1.8-1.6H17a4 4 0 004-4c0-4.4-4-8-9-8z" /><path d="M7.5 12h.01M9.5 8h.01M14.5 8h.01" /></svg>
              Theme
            </button>
            <ThemeNewTip v-if="themeTip" @open="openThemes('', 'tip')" @close="closeThemeTip" />
          </span>
          <button class="btn btn-ghost" :disabled="!player" @click="openChallenge('header')">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></svg>
            Challenge
          </button>
          <button class="btn btn-ghost" :disabled="!player" @click="shareModalOpen = true; track('share_card_open')">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 10.7l6.8-4M8.6 13.3l6.8 4" /></svg>
            Share
          </button>
          <RouterLink v-if="player && !isHardcore" class="btn btn-ghost" :to="{ name: 'twin', params: { username: player.username } }" @click="track('twin_open', { from: 'profile' })">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="6" /><circle cx="15" cy="12" r="6" /></svg>
            Twin
          </RouterLink>
          <RouterLink v-if="wrappedOn && player" class="btn ph-wrapped" :to="{ name: 'wrapped', params: { username: player.username }, query: { year: wrappedOn.year, ...(isHardcore ? { mode: 'hardcore' } : {}) } }" @click="track('wrapped_open', { from: 'profile' })">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
            <span>Your Wrapped {{ wrappedOn.year }}</span>
          </RouterLink>
      </div>
    </div>
    <div class="ph-main">
      <div class="ph-avatar-col">
        <div class="ph-avatar-wrap">
          <div class="ph-avatar" :aria-hidden="isProfileOwner ? null : 'true'">
            <PlayerAvatar :name="player?.username || usernameParam" />
            <!-- The owner's own picture: a pencil on hover (always on a touch screen) that opens Customize, where the picture is changed -->
            <button v-if="player && isProfileOwner" class="ph-avatar-edit" type="button" aria-label="Change your profile picture" @click="customizeOpen = true; track('profile_picture_edit_open')">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>
            </button>
          </div>
          <ProfileThemeAura v-if="wornTheme" :theme="wornTheme" />
          <CombatBadge :skills="latest?.skills" />
        </div>
      </div>
      <div class="ph-info">
        <div class="ph-namerow">
          <h1 class="ph-name">{{ player?.displayName || usernameParam }}<OffHiscoresTag v-if="player?.offHiscores" class="ph-off-tag" :name="player.username" /><PlayerBadge :label="player?.badge" :claimed="!!claim?.claimed" :mine="claim?.mine === 'owner'" /></h1>
          <!-- The one thing an unclaimed profile is waiting for, so it sits by the name and stands out -->
          <button v-if="player && claim && !claim.claimed" class="ph-claim" type="button" @click="openClaim">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z" /><path d="M9 12l2 2 4-4" /></svg>
            {{ claim.mine === 'pending' ? 'Finish claim' : 'Claim' }}
          </button>
        </div>
        <!-- Not found on the hiscores for days in a row: most likely a name change, so say so plainly instead of leaving old numbers looking current -->
        <p v-if="player?.offHiscores" class="ph-off" role="note">
          <b>Not on the hiscores</b>
          <span>We have not been able to find {{ player.displayName }} for {{ player.offHiscores.days }} days in a row, so these numbers are from {{ lastSeenOnHiscores }}. Most likely they changed their name in game; it can also be a ban or a deleted account.</span>
          <RouterLink v-if="isProfileOwner" class="ph-off-link" :to="{ name: 'account', query: { tab: 'profiles' } }">Changed your name? Rename this profile</RouterLink>
        </p>
        <AccountBadge :build="page.build" :iron-kind="page.ironKind" />
        <WorldSwitch v-if="hardcore" :switchable="!!mainPlayer" :world="world" :character="hardcore" :rank="Number(hardcorePlayer?.latest?.overallRank) || 0" @update:world="setWorld" />
        <div v-if="followCounts || ownerActivity || (player && !isProfileOwner)" class="pp-meta">
          <p v-if="followCounts || (player && !isProfileOwner)" class="pp-follows" aria-label="Followers and following">
            <!-- A count with somebody behind it opens the list of them. -->
            <template v-if="followCounts">
            <component :is="followCounts.followers ? 'button' : 'span'" :type="followCounts.followers ? 'button' : undefined" :class="{ 'pp-follow-btn': followCounts.followers }" :aria-haspopup="followCounts.followers ? 'dialog' : undefined" @click="openFollows('followers')"><b>{{ formatCount(followCounts.followers) }}</b> {{ followCounts.followers === 1 ? 'follower' : 'followers' }}</component>
            <component :is="followCounts.following ? 'button' : 'span'" :type="followCounts.following ? 'button' : undefined" :class="{ 'pp-follow-btn': followCounts.following }" :aria-haspopup="followCounts.following ? 'dialog' : undefined" @click="openFollows('following')"><b>{{ formatCount(followCounts.following) }}</b> following</component>
            </template>
            <!-- Following is a plain action beside the counts, not a button -->
            <button v-if="player && !isProfileOwner" class="pp-follow-act" :class="{ 'is-following': isFollowing(player.displayName) }" type="button" :aria-pressed="isFollowing(player.displayName)" :title="loggedIn || isFollowing(player.displayName) ? '' : 'Following needs a free account'" @click="toggleFollow">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9.1C1.1 8.7 3 5 6.4 5c2 0 3.4 1.1 4.2 2.4h2.8C14.2 6.1 15.6 5 17.6 5 21 5 22.9 8.7 21.3 11.9 19 16.4 12 21 12 21z" /></svg>
              {{ isFollowing(player.displayName) ? 'Following' : 'Follow' }}
              <svg v-if="!loggedIn && !isFollowing(player.displayName)" class="btn-lock" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-label="Needs a free account"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>
            </button>
            <!-- Friends is its own thing, made by a request or an invite, so it is shown beside Following and never in place of it. -->
            <span v-if="player && !isProfileOwner && isFriend(player.username || player.displayName)" class="pp-friend" title="You and this player are friends"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>Friends</span>
            <!-- On a claimed profile, anyone who is not yet friends can ask. A waiting request shows as sent. -->
            <span v-else-if="canAskFriend" class="pp-friend-ask">
              <span v-if="friendPending(player.username)" class="pp-friend is-waiting" title="They have been asked. You are told when they answer."><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>Request sent</span>
              <button v-else class="pp-follow-act pp-friend-btn" type="button" :disabled="askingFriend" @click="askFriend"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></svg>Send friend request</button>
            </span>
          </p>
          <p v-if="ownerActivity" class="pp-active" :class="{ 'is-now': ownerActivity.now }" title="When the owner of this claimed profile was last on TickGains"><i aria-hidden="true" />{{ ownerActivity.text }}</p>
        </div>
        <!-- Three figures, each over its name. The long ones are shortened; pointing at one gives it in full. -->
        <ul v-if="latest" class="ph-stats" aria-label="Overall stats">
          <li>Total level <b>{{ latest.overallLevel.toLocaleString('en-US') }}</b></li>
          <li :title="`${latest.overallXp.toLocaleString('en-US')} XP`">Total XP <b>{{ formatXp(latest.overallXp) }}</b></li>
          <li v-if="latest.overallRank > 0" :title="`Rank ${latest.overallRank.toLocaleString('en-US')}`">Rank <b>{{ latest.overallRank < 10_000 ? latest.overallRank.toLocaleString('en-US') : formatXp(latest.overallRank) }}</b></li>
        </ul>
        <p v-if="page.bio" class="pp-bio">{{ page.bio }}</p>
        <!-- What they have earned, as one quiet line: the streak, the fires kept, competition wins and the pinned achievement. -->
        <div class="ph-honours">
          <ProfileFlair v-if="profile" :streak="profile.streak" :achievements="profile.achievements" :pinned-key="page.pinnedAchievement || ''" :competitions="profile.competitions" @open-achievements="setTab('achievements')" />
          <FirekeeperMark v-if="player && !isHardcore" :username="player.username" />
        </div>
        <button v-if="headerGoal" type="button" class="pp-goal" @click="openGoal" :aria-label="`Goal: ${headerGoal.title}, ${headerGoal.percent} percent. ${goalView?.path ? 'See how to get there' : 'Open goals'}`">
          <span class="pp-goal-label">Goal</span>
          <b>{{ headerGoal.title }}</b>
          <span class="pp-goal-bar"><i :style="{ width: headerGoal.percent + '%' }" /></span>
          <span class="pp-goal-pct">{{ headerGoal.percent }}%</span>
        </button>
      </div>
      <div v-if="emblemTheme" class="ph-side">
        <ProfileThemeEmblem :theme="emblemTheme" :locked="themePreviewLocked" />
      </div>
      <HeaderGoal v-if="goalView" :goal="goalView" @open="openGoal" />
    </div>
  </header>

  <FollowListModal v-if="followKind && mainPlayer" :player-id="mainPlayer.id" :display-name="mainPlayer.displayName" :kind="followKind" @close="followKind = ''" />
  <GoalPathModal v-if="goalPathOpen && goalView?.path && player" :goal="goalView" :latest="latest" :history="snapshots" :is-owner="isProfileOwner" :display-name="player.displayName" @close="goalPathOpen = false" @goals="goalPathOpen = false; setTab('goals')" />
  <DayRecapModal v-if="recapDay && player" :day="recapDay" :days="weekDays" :username="player.username" :display-name="player.displayName" @close="recapDay = null" @records="recapDay = null; setTab('records')" />
  <QuickPlannerModal v-if="plannerSkill && latest" :skill="plannerSkill" :xp="xpForSkill(latest, plannerSkill)" :username="player?.username || usernameParam" @close="plannerSkill = ''" />
  <GoalShareModal v-if="shareGoal && player" :username="player.username" :display-name="player.displayName" :goal="shareGoal" @close="shareGoal = null" />
  <CustomizeProfileModal v-if="customizeOpen && player && isProfileOwner" :username="player.username" :page="page" :achievements="profile?.achievements || []" @saved="(p) => (page = p)" @preview="previewTheme" @themes="openThemesFromCustomize" @close="customizeOpen = false" />
  <PageScene v-if="sceneTheme" :theme="sceneTheme" />
  <ProfileThemePicker v-if="themeOpen && player && canDress" :key="player.username" :username="player.username" :display-name="player.displayName" :current="page.theme" :mode="themeMode" :pending="claim?.mine === 'pending'" :start="themeStart" @preview="previewTheme" @saved="(p) => (page = p)" @claim="claimFromTry" @close="themeOpen = false" />
  <ClaimProfileModal v-if="claimOpen && player && claim" :username="player.username" :display-name="player.displayName" :state="claim" :logged-in="loggedIn" @update="(c) => (claim = c)" @close="claimOpen = false" />
  <ChallengeModal v-if="challengeOpen && player" :mode="isHardcore ? 'hardcore' : 'main'" :username="player.username" :display-name="player.displayName" :week-xp="weekGainXp" :source="challengeSource" @close="challengeOpen = false" />
  <MilestoneShareModal v-if="momentShare && player" :key="momentShare.key" :username="player.username" :display-name="player.displayName" :items="momentShare.items" :start="momentShare.start" :mine="isMine" :hardcore="isHardcore" :preview="fakeNinetyNine.length > 0" @close="momentShare = null" />
  <ShareCardModal v-if="shareModalOpen && player" :mode="isHardcore ? 'hardcore' : 'main'" :username="player.username" :initial-skill="shareSkill" @close="shareModalOpen = false" />

  <ProfileCelebrations v-if="player && shownCelebrations.length" :player-id="player.id" :name="player.displayName" :celebrations="shownCelebrations" :can-theme="canDress && !isHardcore" :mine="isMine" :mine-known="claimDone" @share="(items, from) => openMoment(items, from)" @theme="(key) => openThemes(key, 'celebration')" />

  <div v-if="isImportingWomHistory" class="card wom-import-banner">
    <span class="spinner" />
    <p>Still importing historical data from Wise Old Man, the chart and table below will fill in as it finds more.</p>
  </div>

  <PageSkeleton v-if="loading" kind="profile" />

  <template v-else-if="snapshots.length">
    <nav class="profile-tabs pp-tabs" aria-label="Profile sections">
      <button v-for="t in visibleTabs" :key="t.key" :class="{ active: tab === t.key }" @click="setTab(t.key)">{{ t.label }}</button>
    </nav>
    <div v-if="isHardcore && hardcore" class="hl-wrap"><HardcoreLives :character="hardcore" /></div>
    <ProfileOverview v-if="tab === 'overview'" :player="player" :snapshots="snapshots" :profile="profile" :week-days="weekDays" @view-history="setTab('history')" @day="(d) => (recapDay = d)" @skill="openPlanner" @records="setTab('records')" @challenge="openChallenge('overview')" @refresh="refresh" />
    <ProfileActivities v-else-if="tab === 'bosses'" :player-id="player.id" :display-name="player.displayName" :checked-at="player.lastCheckedAt || ''" />
    <ProfileAchievements v-else-if="tab === 'achievements'" :profile="profile" />
    <ProfileRecords v-else-if="tab === 'records'" :player="player" />
    <template v-else-if="tab === 'goals'">
      <ProfileGoalsPublic :username="player.username" :display-name="player.displayName" :player-id="player.id" :goals="goals" :plans="shownPlans" :is-owner="isProfileOwner" :latest="latest" :history="snapshots" :target-id="Number(route.query.goal) || null" @update="applyGoals" @share="(g) => (shareGoal = g)" />
    </template>
    <ProfileHistory v-else-if="tab === 'history'" :profile="profile" :snapshots="snapshots" @share99="(skill) => openMoment([{ type: 'skill_level', skill, value: 99 }], 'history', skill)" />
    <template v-else>
    <div class="stats-toolbar">
      <label class="period-select">
        <span class="period-select-label">Show gains for</span>
        <select v-model="period">
          <option value="day">Today</option>
          <option value="week">Last 7 Days</option>
          <option value="month">Last 30 Days</option>
        </select>
      </label>
    </div>
    <div class="card hiscores-panel">
      <table class="hiscores-table">
        <thead>
          <tr>
            <th class="hs-skill-col">Skill</th>
            <th>Rank</th>
            <th>Level</th>
            <th>Experience</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="skill in HISCORES_SKILL_ORDER"
            :key="skill"
            class="hiscores-row"
            :class="{ 'hiscores-row-static': skill === 'Overall' }"
            :tabindex="skill === 'Overall' ? -1 : 0"
            :role="skill === 'Overall' ? undefined : 'button'"
            :aria-haspopup="skill === 'Overall' ? undefined : 'dialog'"
            @click="openPlanner(skill)"
            @keydown.enter="openPlanner(skill)"
            @keydown.space.prevent="openPlanner(skill)"
          >
            <td class="hs-skill-col">
              <span class="skill-cell">
                <img class="skill-icon" :src="skillIconSrc(skill)" :alt="skill" width="16" height="16" />
                <span class="skill-name">{{ skill }}</span>
                <span v-if="newMilestones[skill]" class="new-milestone" :title="`Reached ${newMilestones[skill].title} in the last 2 days`">New {{ newMilestones[skill].short }}</span>
              </span>
            </td>
            <td>
              <span
                v-if="periodRankGains[skill] > 0"
                class="xp-delta"
                :title="`Climbed ${periodRankGains[skill].toLocaleString('en-US')} ranks ${periodPhrase}`"
              >
                +{{ formatXp(periodRankGains[skill]) }}
              </span>
              {{ rankLabel(rankForSkill(latest, skill)) }}
            </td>
            <td>
              <span v-if="periodLevelGains[skill] > 0" class="xp-delta" :title="`+${periodLevelGains[skill]} levels ${periodPhrase}`">
                +{{ periodLevelGains[skill] }}
              </span>
              {{ levelForSkill(latest, skill).toLocaleString('en-US') }}
            </td>
            <td class="hs-xp-col">
              <span v-if="periodXpGains[skill] > 0" class="xp-delta" :title="`+${periodXpGains[skill].toLocaleString('en-US')} xp ${periodPhrase}`">
                +{{ formatXp(periodXpGains[skill]) }}
              </span>
              {{ xpForSkill(latest, skill).toLocaleString('en-US') }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>


    <div class="gain-tiles">
      <div class="card gain-tile">
        <span class="stat-label">{{ selectedSkill }} gained today</span>
        <span class="stat-value stat-gain">{{ formatSignedXp(gain('day')) }}</span>
      </div>
      <div class="card gain-tile">
        <span class="stat-label">{{ selectedSkill }} gained this week</span>
        <span class="stat-value stat-gain">{{ formatSignedXp(gain('week')) }}</span>
      </div>
      <div class="card gain-tile">
        <span class="stat-label">{{ selectedSkill }} gained this month</span>
        <span class="stat-value stat-gain">{{ formatSignedXp(gain('month')) }}</span>
      </div>
    </div>

    <div class="card">
      <div class="chart-header">
        <h2 class="sec-title">{{ selectedSkill }} XP over time</h2>
      </div>
      <!-- Any one skill, or the total: the chart, the gain tiles above it and the data table all follow the pick -->
      <div class="skill-pick" role="group" aria-label="Skill to chart">
        <button
          v-for="skill in HISCORES_SKILL_ORDER"
          :key="skill"
          type="button"
          class="skill-pick-btn"
          :class="{ 'is-on': selectedSkill === skill }"
          :aria-pressed="selectedSkill === skill"
          :title="skill"
          :aria-label="skill"
          @click="pickChartSkill(skill)"
        >
          <img v-if="skill !== 'Overall'" :src="skillIconSrc(skill)" alt="" width="18" height="18" />
          <span v-else>All</span>
        </button>
      </div>
      <XpLineChart :points="chartPoints" :aria-label="`${selectedSkill} experience over time`" />
      <button class="btn-text table-toggle" @click="showTable = !showTable; track('profile_table_toggle', { open: showTable })">
        {{ showTable ? 'Hide' : 'Show' }} data table
      </button>
      <div v-if="showTable" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="day-toggle-col"></th>
              <th>Updated</th>
              <th>Rank</th>
              <th>Rank Gained</th>
              <th>Level</th>
              <th>Lvl Gained</th>
              <th>XP</th>
              <th>XP Gained</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="month in monthGroups" :key="month.key">
              <tr
                v-if="showMonthGrouping"
                class="month-row"
                tabindex="0"
                role="button"
                :aria-expanded="expandedMonths.has(month.key)"
                @click="toggleMonth(month.key)"
                @keydown.enter="toggleMonth(month.key)"
                @keydown.space.prevent="toggleMonth(month.key)"
              >
                <td class="day-toggle-col">
                  <span class="chevron" :class="{ open: expandedMonths.has(month.key) }">▸</span>
                </td>
                <td>{{ month.label }} <span class="day-row-count">({{ month.days.length }} day{{ month.days.length === 1 ? '' : 's' }})</span></td>
                <td>{{ rankLabel(month.rank) }}</td>
                <td :class="{ 'stat-gain': month.rankGain > 0 }">{{ month.rankGain != null ? formatSignedXp(month.rankGain) : '--' }}</td>
                <td>{{ month.level?.toLocaleString('en-US') }}</td>
                <td :class="{ 'stat-gain': month.levelGain > 0 }">{{ month.levelGain != null ? formatSignedXp(month.levelGain) : '--' }}</td>
                <td>{{ month.xp.toLocaleString('en-US') }}</td>
                <td :class="{ 'stat-gain': month.xpGain > 0 }">{{ month.xpGain != null ? formatSignedXp(month.xpGain) : '--' }}</td>
              </tr>
              <template v-if="!showMonthGrouping || expandedMonths.has(month.key)">
                <template v-for="group in month.days" :key="group.key">
                  <tr
                    class="day-row"
                    :class="{ 'day-row-nested': showMonthGrouping }"
                    tabindex="0"
                    role="button"
                    :aria-expanded="expandedDays.has(group.key)"
                    @click="toggleDay(group.key)"
                    @keydown.enter="toggleDay(group.key)"
                    @keydown.space.prevent="toggleDay(group.key)"
                  >
                    <td class="day-toggle-col">
                      <span class="chevron" :class="{ open: expandedDays.has(group.key) }">▸</span>
                    </td>
                    <td>{{ group.label }} <span class="day-row-count">({{ group.rows.length }})</span></td>
                    <td>{{ rankLabel(group.rank) }}</td>
                    <td :class="{ 'stat-gain': group.rankGain > 0 }">{{ group.rankGain != null ? formatSignedXp(group.rankGain) : '--' }}</td>
                    <td>{{ group.level?.toLocaleString('en-US') }}</td>
                    <td :class="{ 'stat-gain': group.levelGain > 0 }">{{ group.levelGain != null ? formatSignedXp(group.levelGain) : '--' }}</td>
                    <td>{{ group.xp.toLocaleString('en-US') }}</td>
                    <td :class="{ 'stat-gain': group.xpGain > 0 }">{{ group.xpGain != null ? formatSignedXp(group.xpGain) : '--' }}</td>
                  </tr>
                  <template v-if="expandedDays.has(group.key)">
                    <tr v-for="row in group.rows" :key="row.capturedAt" class="hour-row">
                      <td class="day-toggle-col"></td>
                      <td>{{ new Date(row.capturedAt).toLocaleString(undefined, { timeStyle: 'short' }) }}</td>
                      <td>{{ rankLabel(row.rank) }}</td>
                      <td :class="{ 'stat-gain': row.rankGain > 0 }">{{ row.rankGain != null ? formatSignedXp(row.rankGain) : '--' }}</td>
                      <td>{{ row.level?.toLocaleString('en-US') }}</td>
                      <td :class="{ 'stat-gain': row.levelGain > 0 }">{{ row.levelGain != null ? formatSignedXp(row.levelGain) : '--' }}</td>
                      <td>{{ row.xp.toLocaleString('en-US') }}</td>
                      <td :class="{ 'stat-gain': row.xpGain > 0 }">{{ row.xpGain != null ? formatSignedXp(row.xpGain) : '--' }}</td>
                    </tr>
                  </template>
                </template>
              </template>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    </template>
  </template>

  <div v-else class="card">
    <p class="empty-hint">
      {{ player ? 'No snapshots yet for this player.' : `"${usernameParam}" isn't being tracked.` }}
    </p>
  </div>
</template>

<script setup>
import '@/assets/css/player-detail.css'
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/planner+player-detail.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/shared-dashboard+planner+2more.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/dashboard+player-detail.css'
import '@/assets/css/planner+player-detail+shared-plan.css'
import '@/assets/css/player-detail+shared-plan.css'
import '@/assets/css/history-preview+player-detail.css'
import '@/assets/css/admin-claims+dashboard+player-detail.css'
import PageSkeleton from '@/components/PageSkeleton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import CombatBadge from '@/components/CombatBadge.vue'
import { ref, computed, onMounted, watch, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { useThemeDressing } from '@/composables/useThemeDressing'
import { useGainPeriod } from '@/composables/useGainPeriod'
import { useRivals } from '@/composables/useRivals'
import { siteActivity, withYearIfNotCurrent } from '@/utils/time'
import XpLineChart from '@/components/XpLineChart.vue'
import ShareCardModal from '@/components/ShareCardModal.vue'
import MilestoneShareModal from '@/components/profile/MilestoneShareModal.vue'
import { milestoneSlug, parseMilestoneSlug } from '@/utils/milestoneShare'
import ChallengeModal from '@/components/profile/ChallengeModal.vue'
import ClaimProfileModal from '@/components/profile/ClaimProfileModal.vue'
import ClaimTempBanner from '@/components/profile/ClaimTempBanner.vue'
import ProfileThemePicker from '@/components/profile/ProfileThemePicker.vue'
import ThemeNewTip from '@/components/profile/ThemeNewTip.vue'
import { useProfileTheme } from '@/composables/useProfileTheme'
import { dressTheme, themeByKey } from '@/data/profileThemes'
import CustomizeProfileModal from '@/components/profile/CustomizeProfileModal.vue'
import ProfileFlair from '@/components/profile/ProfileFlair.vue'
import AccountBadge from '@/components/profile/AccountBadge.vue'
import WorldSwitch from '@/components/profile/WorldSwitch.vue'
import HardcoreLives from '@/components/profile/HardcoreLives.vue'
import ProfileGoalsPublic from '@/components/profile/ProfileGoalsPublic.vue'
import HeaderGoal from '@/components/profile/HeaderGoal.vue'
const GoalPathModal = defineAsyncComponent(() => import('@/components/profile/GoalPathModal.vue'))
import { headerGoalView } from '@/utils/headerGoal'
import GoalShareModal from '@/components/profile/GoalShareModal.vue'
import { goalsApi } from '@/api/goals'
import { profilePageApi } from '@/api/profilePage'
import { claimsApi } from '@/api/claims'
import { useFollowing } from '@/composables/useFollowing'
import { useFriendRequest, useIsFriend } from '@/composables/useFriends'
import { useAuth } from '@/composables/useAuth'
import { standingInList, standingShown } from '@/utils/claimStanding'
import ProfileCelebrations from '@/components/profile/ProfileCelebrations.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import OffHiscoresTag from '@/components/OffHiscoresTag.vue'
import FirekeeperMark from '@/components/campfires/FirekeeperMark.vue'
import ProfileOverview from '@/components/profile/ProfileOverview.vue'
import ProfileAchievements from '@/components/profile/ProfileAchievements.vue'
import ProfileRecords from '@/components/profile/ProfileRecords.vue'
import ProfileHistory from '@/components/profile/ProfileHistory.vue'
import { playersApi } from '@/api/players'
import { track } from '@/utils/analytics'
import { wrappedSeason } from '@/utils/wrapped'
import { gameDay, startOfGameDay, recentGameDays, formatGameDay, gameMonthKey } from '@/utils/gameDay'
import { weekDaysFrom } from '@/utils/weekDays'
import DayRecapModal from '@/components/profile/DayRecapModal.vue'
import FollowListModal from '@/components/profile/FollowListModal.vue'
import ProfileActivities from '@/components/profile/ProfileActivities.vue'
import {
  SKILL_NAMES,
  skillIconSrc,
  formatXp,
  formatSignedXp,
  xpForSkill,
  levelForSkill,
  rankForSkill,
  xpGain,
  levelGain,
  rankGain,
} from '@/utils/osrsSkills'
import QuickPlannerModal from '@/components/profile/QuickPlannerModal.vue'
import { setPageMeta } from '@/utils/pageMeta'

// Same order (and the same "Overall" row first) as the official OSRS
// hiscores table, not the in-game skills panel's 3-column layout.
const HISCORES_SKILL_ORDER = ['Overall', ...SKILL_NAMES]

const route = useRoute()
const router = useRouter()
const store = usePlayersStore()
const { showToast } = useToast()

// The URL carries the RSN rather than the numeric id, so it reads naturally
// (/player/Dylanz297), we still resolve it to the player's id client-side
// since the API itself is id-based.
const usernameParam = computed(() => route.params.username ?? '')
// Hardcore Worlds: a name can have a second character with its own hiscores table. ?world=hardcore shows it, with the same page and the same
// per-player data (it is just another tracked player), minus the things that belong to the person rather than the character.
const world = computed(() => (route.query.world === 'hardcore' ? 'hardcore' : 'main'))
// A name that only exists on Hardcore Worlds (no normal character is tracked) opens on its Hardcore Worlds character.
const hardcoreOnly = computed(() => !mainPlayer.value && !!hardcorePlayer.value)
const isHardcore = computed(() => world.value === 'hardcore' || hardcoreOnly.value)
const lower = (v) => String(v || '').toLowerCase()
const mainPlayer = computed(() => store.players.find((p) => lower(p.username) === lower(usernameParam.value)) ?? null)
const hardcorePlayer = computed(() => store.hardcorePlayers.find((p) => lower(p.username) === lower(usernameParam.value)) ?? null)
const player = computed(() => (isHardcore.value ? hardcorePlayer.value : mainPlayer.value))
const playerId = computed(() => player.value?.id ?? null)

// The name's Hardcore Worlds character, or null when it has none (looked for once a day on the server).
const hardcore = ref(null)
let hardcoreFor = ''
// Snapshots already fetched, by player id: switching between a name's characters shows the other one at once, with no skeleton and no jump in height.
const snapCache = new Map()
async function snapshotsFor(id) {
  const rows = await store.fetchSnapshots(id)
  snapCache.set(id, rows)
  return rows
}
function prefetchSnapshots(ids) {
  for (const id of ids) if (id && !snapCache.has(id)) snapshotsFor(id).catch(() => {})
}
async function loadHardcore() {
  const id = mainPlayer.value?.id ?? hardcorePlayer.value?.id
  // Only forget the last answer for a different name, so the switch stays put while it is refreshed.
  if (hardcoreFor !== lower(usernameParam.value)) hardcore.value = null
  hardcoreFor = lower(usernameParam.value)
  if (!id) return
  try {
    const { character } = await playersApi.hardcore(id)
    hardcore.value = character
    if (character) prefetchSnapshots([mainPlayer.value?.id, character.id])
    if (character && !store.hardcorePlayers.some((p) => p.id === character.id)) await store.loadPlayer(usernameParam.value)
  } catch {
    hardcore.value = null
  }
}
function setWorld(next) {
  const query = { ...route.query }
  if (next === 'hardcore') query.world = 'hardcore'
  else delete query.world
  delete query.tab
  router.replace({ query })
}

watch(
  [player, usernameParam],
  ([p, username]) => {
    const name = p?.displayName || username
    setPageMeta({
      title: `${name} | OSRS ${p?.mode === 'hardcore' ? 'Hardcore Worlds ' : ''}Player Profile`,
      description: `Explore ${name}'s Old School RuneScape stats, XP history, achievements, and progression on TickGains.`,
      path: `/player/${encodeURIComponent(username)}${p?.mode === 'hardcore' ? '?world=hardcore' : ''}`,
    })
  },
  { immediate: true },
)

// Compare opens against your saved name when you have one (and this is not you), otherwise with this player first.
const { me: myName, isMe } = useRivals()
const compareLink = computed(() => {
  const name = player.value?.username || usernameParam.value
  const mine = myName.value
  const enc = encodeURIComponent
  // Comparing a Hardcore Worlds character: it is the second player (bw=hardcore); on its own it is the first (aw=hardcore).
  if (isHardcore.value) {
    if (mine) return `/compare/${enc(mine)}/${enc(name)}?bw=hardcore`
    return `/compare/${enc(name)}?aw=hardcore`
  }
  return mine && mine.toLowerCase() !== name.toLowerCase() ? `/compare/${enc(mine)}/${enc(name)}` : `/compare/${enc(name)}`
})

const isImportingWomHistory = computed(
  () => player.value?.womImportStatus === 'pending' || player.value?.womImportStatus === 'running',
)

watch(
  () => (isImportingWomHistory.value ? player.value.id : null),
  (id) => id && store.watchImport(id),
  { immediate: true },
)

// While this player's history is importing the store asks how it is going (see
// stores/players.js). Once it flips away from pending/running, re-fetch their
// snapshots so the chart/table pick up whatever history just landed, without
// the user having to reload.
watch(
  () => player.value?.womImportStatus,
  (status, previousStatus) => {
    const wasImporting = previousStatus === 'pending' || previousStatus === 'running'
    if (!wasImporting || status !== 'done' || !playerId.value) return
    store
      .fetchSnapshots(playerId.value)
      .then((rows) => {
        snapshots.value = rows
      })
      .catch(() => {})
  },
)

const snapshots = ref([])

// --- profile tabs (kept in ?tab= so a tab is linkable; history.replaceState
// rather than router.replace so switching never scrolls the page to the top)
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'stats', label: 'Stats' },
  { key: 'bosses', label: 'Bosses & more' },
  { key: 'achievements', label: 'Achievements' },
  { key: 'records', label: 'Records' },
  { key: 'goals', label: 'Goals' },
  { key: 'history', label: 'History' },
]
// Records and goals belong to the person, not a character, so the Hardcore Worlds view leaves them out.
const visibleTabs = computed(() => (isHardcore.value ? TABS.filter((t) => !['records', 'goals'].includes(t.key)) : TABS))
const tab = ref(TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'overview')
// A link to another tab of the profile already open (the new-feature note) switches to it.
watch(
  () => route.query.tab,
  (key) => {
    if (TABS.some((t) => t.key === key)) tab.value = key
  },
)
function setTab(key) {
  tab.value = key
  track('profile_tab', { tab: key })
  const url = new URL(window.location.href)
  if (key === 'overview') url.searchParams.delete('tab')
  else url.searchParams.set('tab', key)
  window.history.replaceState(window.history.state, '', url)
}

const profile = ref(null)
async function loadProfile() {
  if (!playerId.value) return
  try {
    profile.value = await playersApi.profile(playerId.value)
  } catch {
    profile.value = null
  }
}
watch([playerId, () => snapshots.value.length], loadProfile, { immediate: true })

// Who follows this profile and who its owner follows: the counts, and which of the two lists is open ('' for neither).
const followCounts = ref(null)
const followKind = ref('')
function openFollows(kind) {
  if (followCounts.value?.[kind]) followKind.value = kind
}
// Opening someone from a list (or going to any other profile) leaves the list behind.
watch(() => route.params.username, () => (followKind.value = ''))
const formatCount = (n) => Number(n).toLocaleString('en-US')
// Followers belong to the person (the normal character's profile), so they stay the same whichever character is shown and never blink on a switch.
async function loadFollowCounts() {
  const id = mainPlayer.value?.id
  if (!id) return
  try {
    followCounts.value = await playersApi.followCounts(id)
  } catch {
    followCounts.value = null
  }
}
watch(() => mainPlayer.value?.id, (id, prev) => {
  if (!id || id !== prev) followCounts.value = null
  loadFollowCounts()
}, { immediate: true })
// One event per profile opened (not per refresh).
watch(
  playerId,
  (id, prev) => {
    if (id && id !== prev) track('profile_view', { tab: tab.value, source: document.referrer ? 'referrer' : 'direct' })
  },
  { immediate: true },
)

// XP gained per game day (6 AM to 6 AM Eastern) over the last 7 days, oldest first. Each snapshot's gain is
// credited to its own day, starting from the newest snapshot before the window, so the days add up to the
// same 7-day total as the stats table and a gap in older data can never be dumped onto one day.
const weekDays = computed(() => weekDaysFrom(trackedSnapshots.value))

const loading = ref(true)
const checkingWomHistory = ref(false)
const shareModalOpen = ref(false)
// December and January: a button to the year in review.
const wrappedOn = wrappedSeason().open ? wrappedSeason() : null
const shareSkill = ref('Overall')
const { isFollowing, toggle: toggleFollowing } = useFollowing()
// A friend's profile says so beside Follow / Following (being friends is separate from following).
const isFriend = useIsFriend()
const { pending: friendPending, send: sendFriend } = useFriendRequest()
const askingFriend = ref(false)
// Only a claimed profile has someone to ask, and not your own or one you are already friends with.
const canAskFriend = computed(() => !!player.value && claim.value?.claimed === true && !isProfileOwner.value)
async function askFriend() {
  const name = player.value?.username
  if (!name || askingFriend.value) return
  // Asking needs an account with a claimed profile of its own (the request says who it is from).
  if (!loggedIn.value) return router.push({ name: 'signup', query: { next: route.fullPath } })
  askingFriend.value = true
  const status = await sendFriend(name)
  askingFriend.value = false
  if (status) track('friend_request', { status, source: 'profile' })
}
async function toggleFollow() {
  const name = player.value?.displayName
  if (!name) return
  const now = await toggleFollowing(name)
  // null: the visitor was asked to sign in, nothing changed.
  if (now === null) return
  track(now ? 'follow' : 'unfollow', { source: 'profile' })
  loadFollowCounts()
}
// How this profile relates to the signed-in visitor (claimed? owned by them?). Loaded below.
const claim = ref(null)
// Whether the claim has been read for this profile (or could not be), so the page knows whether the viewer is its owner.
const claimDone = ref(false)
// What the owner added to this profile (bio, status, hidden tabs). Visitors get it too.
const blankPage = () => ({ bio: '', pinnedAchievement: null, hasAvatar: false, avatarV: null, build: 'main', ironKind: null, theme: null })
const page = ref(blankPage())
const customizeOpen = ref(false)
// Which player `page` and `claim` were last read for ('' while neither has answered).
const pageFor = ref('')
const claimFor = ref('')
// Public goals the owner set, with live progress; the pinned one shows in the header.
const goals = ref([])
const shareGoal = ref(null)
// The plan the owner shows on the profile (null when none): its name and overall progress.
const goalPlan = ref(null)
// Every plan shown on the profile (goal plan first), as cards on the Goals tab.
const shownPlans = ref([])
// What the server answered after a change on the Goals tab: { goals, plan, plans } (parts may be missing).
function applyGoals(r) {
  if (r.goals) goals.value = r.goals
  if (r.plan !== undefined) goalPlan.value = r.plan
  if (r.plans) shownPlans.value = r.plans
}
const pinnedGoal = computed(() => goals.value.find((g) => g.pinned && !g.fromPlan) || null)
// The header shows the plan when there is one, otherwise the goal pinned by hand.
const headerGoal = computed(() => (goalPlan.value ? { title: goalPlan.value.name, percent: goalPlan.value.percent } : pinnedGoal.value))
// The same goal told in full, for the wide header: what, where they are, how long is left.
const goalView = computed(() => (headerGoal.value ? headerGoalView({ plan: goalPlan.value, shown: shownPlans.value, goals: goals.value, latest: latest.value, history: snapshots.value }) : null))
// Pressing the goal shows the road to it; a goal with no skill to work out (finished, or a plan that is not shared) opens the Goals tab.
const goalPathOpen = ref(false)
const openGoal = () => {
  if (goalView.value?.path) goalPathOpen.value = true
  else setTab('goals')
}
watch(() => player.value?.username, () => (goalPathOpen.value = false))
watch(
  () => player.value?.username,
  async (name) => {
    goals.value = []
    goalPlan.value = null
    shownPlans.value = []
    if (!name) return
    try {
      const res = await goalsApi.list(name)
      goals.value = res.goals
      goalPlan.value = res.plan
      shownPlans.value = res.plans || []
    } catch {
      goals.value = []
      goalPlan.value = null
      shownPlans.value = []
    }
  },
  { immediate: true },
)
const isProfileOwner = computed(() => claim.value?.mine === 'owner')
// The last time the hiscores did have them.
const lastSeenOnHiscores = computed(() => (player.value?.lastCheckedAt ? new Date(player.value.lastCheckedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'the last time they were found'))
// Claimed profiles only: when the person behind it was last on the site (not when the character last gained XP).
const ownerActivity = computed(() => siteActivity(claim.value?.lastActiveAt))
// Development only: ?fake99=agility,firemaking,runecrafting shows a fresh 99 in each of those skills (up to six, in that order) on any profile
// (nothing is saved), to watch the celebration. Names can be in any case; "runecrafting" works for Runecraft.
const fakeNinetyNine = import.meta.env.DEV
  ? String(route.query.fake99 || '')
      .split(/[,\s]+/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
      .map((x) => SKILL_NAMES.find((n) => n !== 'Overall' && n.toLowerCase() === x) || SKILL_NAMES.find((n) => n !== 'Overall' && x.startsWith(n.toLowerCase())) || '')
      .filter((n, i, all) => n && all.indexOf(n) === i)
      .slice(0, 6)
  : []
const shownCelebrations = computed(() => {
  const real = profile.value?.celebrations || []
  if (!fakeNinetyNine.length) return real
  const fakes = fakeNinetyNine.map((skill, i) => ({ type: 'skill_level', skill, value: 99, title: `99 ${skill}`, occurredAt: new Date(Date.now() - i * 60_000).toISOString(), cheers: 0, cheered: false }))
  return [...fakes, ...real]
})
watch(
  () => player.value?.username,
  async (name) => {
    page.value = blankPage()
    pageFor.value = ''
    if (!name) return
    try {
      const read = await profilePageApi.get(name)
      if (player.value?.username !== name) return
      page.value = read
      pageFor.value = name
    } catch {
      page.value = blankPage()
    }
  },
  { immediate: true },
)
const claimOpen = ref(false)
const { loggedIn, profiles: myProfiles, pendingClaims, provisionalClaims } = useAuth()
function openClaim() {
  claimOpen.value = true
  track('claim_open', { signed_in: loggedIn.value })
}
// Whether this profile is claimed, and how it relates to the signed-in visitor. Reloaded on login or logout.
watch(
  [() => player.value?.username, loggedIn],
  async ([name]) => {
    claim.value = null
    claimFor.value = ''
    claimDone.value = false
    if (!name) return
    try {
      const read = await claimsApi.get(name)
      if (player.value?.username !== name) return
      claim.value = read
      claimFor.value = name
    } catch {
      claim.value = null
    }
    if (player.value?.username === name) claimDone.value = true
  },
  { immediate: true },
)
// The profile's colour theme: the saved one, or the one being tried on in the picker. It dresses the whole page while this profile is open.
// The scenes are only fetched for a profile that wears one.
const PageScene = defineAsyncComponent(() => import('@/components/profile/PageScene.vue'))
const ProfileThemeAura = defineAsyncComponent(() => import('@/components/profile/ProfileThemeAura.vue'))
const ProfileThemeEmblem = defineAsyncComponent(() => import('@/components/profile/ProfileThemeEmblem.vue'))
const { themeOpen, themeStart, themePreview, themePreviewLocked, previewTheme, themeMode, canDress, openThemes, claimFromTry, themeTip, closeThemeTip } = useThemeDressing({
  player, claim, claimFor, page, pageFor, route, router, openClaim, claimOpen, showToast,
  hasOwnProfile: computed(() => !!myProfiles.value.length),
})
function openThemesFromCustomize() {
  customizeOpen.value = false
  openThemes('', 'customize')
}
const themeKey = computed(() => themePreview.value ?? page.value.theme)
// Every theme but the site's own marks the picture with something of its own.
const wornTheme = computed(() => themeByKey(themeKey.value))
// Earned themes have a scene along the bottom of the window: faint behind the profile, and in full view at the bottom of the page.
// A cape theme shows the cape this player would wear for it: plain with one 99, trimmed with more, and its own treatment at 200M XP.
const sceneTheme = computed(() => (themeByKey(themeKey.value)?.scene ? dressTheme(themeByKey(themeKey.value), latest.value?.skills) : null))
// Cape themes and campfire themes also hold something up in the header.
const emblemTheme = computed(() => (sceneTheme.value?.cape || sceneTheme.value?.group === 'fire' ? sceneTheme.value : null))
useProfileTheme(() => themeKey.value)
// The account's claims are read again while one is open, and when its notice is pressed. If they now say something else about this name,
// a page that was already open reads the claim again.
watch(
  () => standingInList(player.value?.username, { profiles: myProfiles.value, pending: pendingClaims.value, provisional: provisionalClaims.value }),
  async (now) => {
    const name = player.value?.username
    if (!name || !claim.value || now === standingShown(claim.value)) return
    try {
      const fresh = await claimsApi.get(name)
      if (player.value?.username === name) claim.value = fresh
    } catch {
      // Keep what the page already shows.
    }
  },
)
const challengeOpen = ref(false)
const challengeSource = ref('header')
function openChallenge(source) {
  challengeSource.value = source
  challengeOpen.value = true
}
// The last 7 game days of XP, the same numbers the week strip shows.
const weekGainXp = computed(() => weekDays.value.reduce((sum, d) => sum + d.xp, 0))
// The share window for big milestones (a 99, 200M XP, a big total). `items` are { type, skill, value, occurredAt? }; one with a date already
// on the profile (a recent 99) borrows it, so the words can say "just".
const momentShare = ref(null)
function openMoment(items, from, start = '') {
  const known = profile.value?.celebrations || []
  const list = (items || [])
    .filter((m) => milestoneSlug(m))
    .map((m) => ({ type: m.type, skill: m.skill || '', value: Number(m.value), occurredAt: m.occurredAt || known.find((c) => c.type === m.type && c.skill === (m.skill || '') && c.value === Number(m.value))?.occurredAt || null }))
  if (!list.length) return
  momentShare.value = { items: list, start: start ? milestoneSlug(list.find((m) => m.skill === start) || list[0]) : milestoneSlug(list[0]), key: list.map(milestoneSlug).join() }
  track('milestone_share_open', { source: from })
}
// This profile is the viewer's own: they claimed it, or saved its name as theirs on this device.
const isMine = computed(() => ['owner', 'pending'].includes(claim.value?.mine) || isMe(player.value?.username))
// A link can ask for the window: ?share=200m-mining. It opens once the profile is read, for something this player really has, and is used once.
watch(
  [() => route.query.share, () => player.value?.id, profile],
  ([wanted]) => {
    if (!wanted || !player.value || !profile.value) return
    const m = parseMilestoneSlug(String(wanted))
    const query = { ...route.query }
    delete query.share
    router.replace({ query })
    const have = m && (profile.value.achievements || []).some((a) => a.type === m.type && a.skill === m.skill && a.value === m.value && a.completed)
    if (have) openMoment([m], 'link')
  },
  { immediate: true },
)
// Skills with a 99 (or 200M XP) reached in the last 2 days get a small badge in the stats table.
const newMilestones = computed(() => {
  const out = {}
  for (const c of profile.value?.celebrations || []) {
    if (!c.skill || out[c.skill]) continue
    if (Date.now() - new Date(c.occurredAt).getTime() > 2 * 86_400_000) continue
    out[c.skill] = { title: c.title, short: c.type === 'skill_xp' ? '200M' : String(c.value) }
  }
  return out
})
const showTable = ref(false)
const selectedSkill = ref('Overall')
function pickChartSkill(skill) {
  if (skill === selectedSkill.value) return
  selectedSkill.value = skill
  track('profile_chart_skill', { skill })
}
// Clicking a skill in the hiscores opens its quick planner in a modal; nothing else on the page changes.
const recapDay = ref(null)
const plannerSkill = ref('')
function openPlanner(skill) {
  if (skill === 'Overall') return
  track('profile_skill_planner', { skill })
  plannerSkill.value = skill
}

// A Hardcore Worlds character starts over when it resets: the page shows the life it is on now (earlier ones are in the Lives list).
const currentLife = (rows) => {
  if (!isHardcore.value || !rows.length) return rows
  const top = Math.max(...rows.map((r) => r.life || 1))
  return rows.filter((r) => (r.life || 1) === top)
}

async function load() {
  // Switching characters: what was already fetched shows straight away (and is refreshed below), so the page does not collapse into the skeleton.
  loading.value = !(playerId.value && snapCache.has(playerId.value))
  // Only this name is read, not the whole list. Asked unless the character being shown is already here (a name with no normal character might be a
  // Hardcore Worlds one, and both come back, so that is known before saying it is not tracked).
  if (!mainPlayer.value || (isHardcore.value && !hardcorePlayer.value)) {
    try {
      await store.loadPlayer(usernameParam.value)
    } catch {
      showToast('Could not load this player.')
    }
    // An old name of a renamed profile: go to the profile under its new name (the address changes, the page does not reload).
    const now = store.newNameOf(usernameParam.value)
    if (now && lower(now) !== lower(usernameParam.value)) {
      router.replace({ params: { username: now }, query: route.query })
      return
    }
  }
  if (!tab.value || !visibleTabs.value.some((t) => t.key === tab.value)) tab.value = 'overview'
  loadHardcore()

  if (!playerId.value) {
    // Unknown RSN in the URL, nothing to fetch.
    snapshots.value = []
    loading.value = false
    return
  }

  try {
    const cached = snapCache.get(playerId.value)
    if (cached) snapshots.value = currentLife(cached)
    snapshots.value = currentLife(await snapshotsFor(playerId.value))
  } catch {
    showToast("Could not load this player's history.")
    snapshots.value = []
  } finally {
    loading.value = false
  }

  // Check for updates whenever this page loads, rather than only on the
  // hourly scheduler or a manual refresh. Runs after the saved data is
  // already showing, so a slow hiscores fetch never blocks the page,
  // snapshots.value is swapped in once the refresh completes.
  try {
    await store.refreshPlayer(playerId.value)
    snapshots.value = currentLife(await snapshotsFor(playerId.value))
  } catch {
    // Non-fatal, the page already has the last saved data.
  }
}
onMounted(load)

watch(() => `${route.params.username}|${route.query.world || ''}`, load)

const latest = computed(() => snapshots.value[snapshots.value.length - 1] ?? null)

// Dropdown above the hiscores table, which window its per-skill deltas
// show. "day" means the calendar day (resets at 6 AM Eastern), "week"/
// "month" are rolling 7/30-day windows. Shared across pages for the session.
const { period } = useGainPeriod()
watch(period, (p) => track('profile_gain_period', { period: p }))
const periodPhrase = computed(
  () => ({ day: 'today', week: 'in the last 7 days', month: 'in the last 30 days' })[period.value],
)

// Per-skill xp/level/rank gained over the selected period, computed once
// per snapshot load/period change rather than re-walking history on every
// row's render.
const periodXpGains = computed(() => buildGainMap(xpGain))
const periodLevelGains = computed(() => buildGainMap(levelGain))
const periodRankGains = computed(() => buildGainMap(rankGain))

// Gains only look at snapshots TickGains tracked itself. Imported history before the player was added is
// months apart and would turn a 7-day window into the whole gap.
const trackedSnapshots = computed(() => {
  const created = player.value?.createdAt ? new Date(player.value.createdAt).getTime() - 60_000 : null
  const list = created == null ? snapshots.value : snapshots.value.filter((s) => new Date(s.capturedAt).getTime() >= created)
  return list.length ? list : snapshots.value
})

function buildGainMap(gainFn) {
  const map = {}
  for (const skill of HISCORES_SKILL_ORDER) {
    map[skill] = gainFn(trackedSnapshots.value, skill, period.value)
  }
  return map
}

function rankLabel(rank) {
  return rank ? rank.toLocaleString('en-US') : '--'
}

function gain(gainPeriod) {
  return xpGain(trackedSnapshots.value, selectedSkill.value, gainPeriod)
}

// Same "no-gain snapshots dropped" rule as snapshotRows below, so the chart
// doesn't draw flat segments for refreshes that gained nothing in this skill.
const chartPoints = computed(() => {
  const list = snapshots.value
  return list
    .filter((s, i) => i === 0 || xpForSkill(s, selectedSkill.value) > xpForSkill(list[i - 1], selectedSkill.value))
    .map((s) => ({ x: new Date(s.capturedAt).getTime(), y: xpForSkill(s, selectedSkill.value) }))
})

// Per-refresh xp/level/rank gained (the breakdown behind the daily totals
// shown inline above), each row's delta from the snapshot before it,
// newest first. Refreshes that gained no xp for this skill are left out,
// they're not meaningful "updates" to show in the breakdown.
const snapshotRows = computed(() => {
  const list = snapshots.value
  return [...list]
    .map((s, i) => {
      const prev = i > 0 ? list[i - 1] : null
      const rank = rankForSkill(s, selectedSkill.value)
      const prevRank = prev ? rankForSkill(prev, selectedSkill.value) : null
      return {
        capturedAt: s.capturedAt,
        rank,
        rankGain: prev && rank != null && prevRank != null ? prevRank - rank : null,
        level: levelForSkill(s, selectedSkill.value),
        levelGain: prev ? levelForSkill(s, selectedSkill.value) - levelForSkill(prev, selectedSkill.value) : null,
        xp: xpForSkill(s, selectedSkill.value),
        xpGain: prev ? xpForSkill(s, selectedSkill.value) - xpForSkill(prev, selectedSkill.value) : null,
      }
    })
    .filter((row) => row.xpGain == null || row.xpGain > 0)
    .reverse()
})

// Same rows, bucketed by calendar day (newest day first, same as
// snapshotRows) with per-day totals summed from each row's own gain,
// rows stay newest-first within a day too, so a group's first row is
// always its end-of-day snapshot.
const groupedSnapshotRows = computed(() => {
  const groups = []
  const byDay = new Map()
  for (const row of snapshotRows.value) {
    const key = gameDay(row.capturedAt)
    let group = byDay.get(key)
    if (!group) {
      group = {
        key,
        label: formatGameDay(key, withYearIfNotCurrent(new Date(`${key}T12:00:00Z`), { weekday: 'short', month: 'short', day: 'numeric' })),
        rows: [],
        rank: row.rank,
        level: row.level,
        xp: row.xp,
        rankGain: null,
        levelGain: null,
        xpGain: null,
      }
      byDay.set(key, group)
      groups.push(group)
    }
    group.rows.push(row)
    if (row.rankGain != null) group.rankGain = (group.rankGain ?? 0) + row.rankGain
    if (row.levelGain != null) group.levelGain = (group.levelGain ?? 0) + row.levelGain
    if (row.xpGain != null) group.xpGain = (group.xpGain ?? 0) + row.xpGain
  }
  return groups
})

const expandedDays = ref(new Set())
function toggleDay(key) {
  const next = new Set(expandedDays.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedDays.value = next
}

// Day groups bucketed by calendar month (newest month first, same ordering
// as groupedSnapshotRows), only actually used as a collapsing level when
// there's data outside the current month, so a freshly-added player's
// table stays a flat day list instead of a single redundant month wrapper.
const monthGroups = computed(() => {
  const groups = []
  const byMonth = new Map()
  for (const day of groupedSnapshotRows.value) {
    const key = gameMonthKey(day.key)
    let group = byMonth.get(key)
    if (!group) {
      group = {
        key,
        label: formatGameDay(`${key}-01`, { month: 'long', year: 'numeric' }),
        days: [],
        rank: day.rank,
        level: day.level,
        xp: day.xp,
        rankGain: null,
        levelGain: null,
        xpGain: null,
      }
      byMonth.set(key, group)
      groups.push(group)
    }
    group.days.push(day)
    if (day.rankGain != null) group.rankGain = (group.rankGain ?? 0) + day.rankGain
    if (day.levelGain != null) group.levelGain = (group.levelGain ?? 0) + day.levelGain
    if (day.xpGain != null) group.xpGain = (group.xpGain ?? 0) + day.xpGain
  }
  return groups
})

const showMonthGrouping = computed(() => {
  if (monthGroups.value.length > 1) return true
  const onlyMonth = monthGroups.value[0]
  if (!onlyMonth) return false
  return onlyMonth.key !== gameMonthKey(gameDay(Date.now()))
})

const expandedMonths = ref(new Set())
function toggleMonth(key) {
  const next = new Set(expandedMonths.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedMonths.value = next
}

async function refresh() {
  track('profile_refresh')
  try {
    await store.refreshPlayer(playerId.value)
    snapshots.value = currentLife(await snapshotsFor(playerId.value))
    showToast('Synced the latest hiscores.')
  } catch {
    showToast('Could not refresh right now.')
  }
}

async function checkWomHistory() {
  track('profile_check_history')
  checkingWomHistory.value = true
  try {
    await store.checkWomHistory(playerId.value)
    showToast('Checking Wise Old Man for historical data in the background.')
  } catch {
    showToast('Could not start the Wise Old Man check right now.')
  } finally {
    checkingWomHistory.value = false
  }
}
</script>
