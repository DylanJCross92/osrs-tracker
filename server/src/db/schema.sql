-- A tracked player is just an RSN (no accounts in this app, anyone running
-- it can add/remove players), with a growing history of hiscores snapshots
-- taken on a timer (see jobs/osrsSync.js).
CREATE TABLE IF NOT EXISTS players (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Legacy-history backfill from Wise Old Man runs in the background, either
-- automatically when a player is added or on demand via the "Check Wise Old
-- Man" button for a player who hasn't been checked yet (see
-- players.service.js), this tracks its progress/outcome so the UI can show
-- "still importing" without blocking, and knows when to hide that button.
-- 'none' = never checked, 'pending'/'running' = in progress, 'done'/'failed'
-- = checked (done may still mean "found nothing", wom_imported_count tells
-- you which).
ALTER TABLE players ADD COLUMN IF NOT EXISTS wom_import_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE players ADD COLUMN IF NOT EXISTS wom_imported_count INTEGER;
-- Where a history import stands if the server stops (a deploy): which lane it was in (a person's own player goes ahead of clan members) and the
-- offset of the next page to fetch, so it carries on from there instead of starting again.
ALTER TABLE players ADD COLUMN IF NOT EXISTS wom_import_background BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE players ADD COLUMN IF NOT EXISTS wom_import_offset INTEGER NOT NULL DEFAULT 0;

-- One-time fix for players added before wom_imported_count existed: an
-- earlier migration defaulted them to 'done', which is indistinguishable
-- from "checked, found nothing", wom_imported_count IS NULL is exactly the
-- players that were never actually checked, so re-flag them as 'none'.
UPDATE players SET wom_import_status = 'none' WHERE wom_import_status = 'done' AND wom_imported_count IS NULL;

-- overall_xp/level/rank are denormalized out of `skills` so the player list
-- and the "Overall" chart series never have to unpack JSONB just to sort or plot.
CREATE TABLE IF NOT EXISTS snapshots (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  overall_xp BIGINT NOT NULL,
  overall_level INTEGER NOT NULL,
  overall_rank INTEGER,
  skills JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS snapshots_player_captured_idx ON snapshots (player_id, captured_at);

-- Every boss, clue scroll tier and minigame the hiscores report for a player, kept as history alongside the skill snapshots (not shown anywhere
-- yet). `activities` is { "Zulrah": [score, rank] } with only the activities the player has a score in (a missing name means none). A row is added when any score changes and
-- on a player's first check, so it is a change log: the value at any moment is the newest row at or before it. See services/activities.service.js.
CREATE TABLE IF NOT EXISTS activity_snapshots (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  activities JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_snapshots_player_captured_idx ON activity_snapshots (player_id, captured_at);

-- A "frozen" shareable progress card, the computed numbers are captured
-- once at share time and never recomputed, so a link someone shares today
-- still shows the same numbers next week (see cards.service.js). A "live"
-- share skips this table entirely and always reflects the current period.
CREATE TABLE IF NOT EXISTS shared_cards (
  slug TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  card_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Profile badge shown next to a player's name (e.g. "Admin Founder"). Set
-- directly in the database; there is deliberately no public API to edit it.
ALTER TABLE players ADD COLUMN IF NOT EXISTS badge TEXT;
UPDATE players SET badge = 'Admin / Founder' WHERE lower(username) = 'dylanz297' AND badge IS NULL;
UPDATE players SET badge = 'Admin / Founder' WHERE badge = 'Admin Founder';

-- Achievement/timeline milestones detected from snapshots (see
-- milestones.service.js). One row per (player, kind, skill, value); the
-- unique key makes detection idempotent. occurred_at is the first snapshot
-- that showed the milestone, NULL means it was already achieved when the
-- player's earliest data begins, so the real date is unknown (never guessed).
CREATE TABLE IF NOT EXISTS player_milestones (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  milestone_type TEXT NOT NULL,
  skill TEXT NOT NULL DEFAULT '',
  value BIGINT NOT NULL,
  occurred_at TIMESTAMPTZ,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'snapshot',
  UNIQUE (player_id, milestone_type, skill, value)
);
CREATE INDEX IF NOT EXISTS player_milestones_player_idx ON player_milestones (player_id, occurred_at);
CREATE INDEX IF NOT EXISTS player_milestones_recent_idx ON player_milestones (milestone_type, value, occurred_at DESC);

-- Last time the hiscores were successfully fetched for this player, even when
-- nothing changed (an unchanged fetch saves no snapshot, so snapshots alone
-- can't say when we last checked).
ALTER TABLE players ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ;

-- Checks in a row that did not find the player on the hiscores, counted in separate days (see utils/hiscoresMiss.js): not_found_days, when the first
-- miss was and when the latest was. A successful check resets all three. Three days in a row marks the player as off the hiscores, most likely a name change.
ALTER TABLE players ADD COLUMN IF NOT EXISTS not_found_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS not_found_since TIMESTAMPTZ;
ALTER TABLE players ADD COLUMN IF NOT EXISTS not_found_at TIMESTAMPTZ;

-- Weekly "Player Spotlight": picked once per period and stored, so the
-- featured player stays stable all week and isn't repeated back-to-back.
CREATE TABLE IF NOT EXISTS discover_spotlights (
  period_key TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Last time we observed this player gain xp. Drives the sync tiers: players
-- with no gain for a few days are only re-checked daily (see jobs/sync.js).
-- Backfilled once from snapshot history; NULL = never seen gaining (falls
-- back to created_at).
ALTER TABLE players ADD COLUMN IF NOT EXISTS last_xp_gain_at TIMESTAMPTZ;
UPDATE players p
SET last_xp_gain_at = sub.t
FROM (
  SELECT player_id, MAX(captured_at) FILTER (WHERE overall_xp > prev_xp) AS t
  FROM (
    SELECT player_id, captured_at, overall_xp,
           LAG(overall_xp) OVER (PARTITION BY player_id ORDER BY captured_at) AS prev_xp
    FROM snapshots
  ) x
  GROUP BY player_id
) sub
WHERE p.id = sub.player_id AND p.last_xp_gain_at IS NULL AND sub.t IS NOT NULL;


-- "Congratulate" clicks on a recent 99 or 200M milestone. One per visitor per milestone; the visitor is stored only
-- as a salted hash of their IP address (never the address itself), purely to stop repeat clicks.
CREATE TABLE IF NOT EXISTS milestone_cheers (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  milestone_type TEXT NOT NULL,
  skill TEXT NOT NULL DEFAULT '',
  value BIGINT NOT NULL,
  visitor_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (player_id, milestone_type, skill, value, visitor_hash)
);
CREATE INDEX IF NOT EXISTS milestone_cheers_lookup_idx ON milestone_cheers (player_id, milestone_type, skill, value);

-- A signed-in account that has already watched the celebration for a recent milestone (the animation over a profile with a new 99).
-- Kept against the account so it is never shown to them again on any device. Signed-out visitors are tracked only in their own tab.
CREATE TABLE IF NOT EXISTS celebration_seen (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  milestone_type TEXT NOT NULL,
  skill TEXT NOT NULL DEFAULT '',
  value BIGINT NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, player_id, milestone_type, skill, value)
);


-- People who asked to hear about news and new features (for example profile claiming). Only an email address and
-- where they signed up from; nothing else. unsub_token goes in the link of every email we send so anyone can leave
-- with one click. Rows are never sent to anyone, and unsubscribed rows stay (flagged) so we do not email them again.
CREATE TABLE IF NOT EXISTS email_subscribers (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  unsub_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  unsubscribed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS email_subscribers_email_idx ON email_subscribers (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS email_subscribers_token_idx ON email_subscribers (unsub_token);

-- Accounts. Email and password only for now; the account is how someone keeps their settings across devices. Profile
-- claiming will hang off users.id later, so nothing about OSRS names lives here beyond the synced preferences.
-- password_hash is "scrypt$salt$hash" (see utils/password.js). settings is a small JSON object of preferences.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (lower(email));

-- Only a SHA-256 of the session token is stored, so a copy of this table cannot be used to sign in.
CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions (user_id);

-- One-hour, single-use links for choosing a new password (token stored hashed, like sessions).
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets (user_id);

-- A new account cannot be used until its email address is confirmed. The link in the confirmation email carries a
-- token (stored hashed); newsletter remembers the "email me news" box from the sign-up form until then.
CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  newsletter BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS email_verifications_user_idx ON email_verifications (user_id);

-- Account roles. Everyone starts as a plain "user"; "admin" and "owner" are only ever granted on the server (the owner's
-- email is set in the OWNER_EMAIL environment variable), never from anything a visitor sends.
ALTER TABLE users ADD COLUMN IF NOT EXISTS roles TEXT[] NOT NULL DEFAULT '{user}';
-- The last UTC day this account was seen using the site (a sign-in or a returning visit), so a returning visit is counted once a day.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_day DATE;
-- The last moment this account was seen using the site (touched at most every few minutes), for the owner's Active accounts list.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

-- Profile claims. A signed-in account asks to claim a tracked OSRS name, gets a short code, and sends it in game to the
-- site owner, who types it in to approve. The one 'verified' row for a player IS the ownership record (the unique index
-- below allows only one owner per profile). Codes are only unique among pending claims, so they can be short.
CREATE TABLE IF NOT EXISTS profile_claims (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'cancelled', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  decided_at TIMESTAMPTZ,
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS profile_claims_code_pending_idx ON profile_claims (code) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS profile_claims_user_player_pending_idx ON profile_claims (user_id, player_id) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS profile_claims_player_owner_idx ON profile_claims (player_id) WHERE status = 'verified';
CREATE INDEX IF NOT EXISTS profile_claims_user_idx ON profile_claims (user_id);
-- When the claimant says they will be in game (so the owner knows when to log on), and when they last pinged the owner.
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS online_from TIMESTAMPTZ;
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS online_until TIMESTAMPTZ;
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS last_ping_at TIMESTAMPTZ;
-- A temporary grant: the owner lets a claimant in before the in-game code check (for example when they are in another timezone). The
-- row is 'verified' (so it owns the profile) with provisional_until set; the code check clears it, and when it passes the claim is closed
-- ('expired') and the profile is free again. NULL means a fully verified claim.
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS provisional_until TIMESTAMPTZ;

-- Messages between the site owner and the person claiming a profile, to arrange a time to meet in game. from_owner says which side wrote
-- it; read_at is when the OTHER side opened it (NULL = unread).
CREATE TABLE IF NOT EXISTS claim_messages (
  id SERIAL PRIMARY KEY,
  claim_id INTEGER NOT NULL REFERENCES profile_claims(id) ON DELETE CASCADE,
  from_owner BOOLEAN NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS claim_messages_claim_idx ON claim_messages (claim_id, id);

-- The notification inbox. Unlike the live items on the avatar (waiting claims, codes still to send), these are stored
-- events with a read state: "your claim was approved", "a player you follow reached 99". dedupe_key stops the same
-- event from being added twice for one account.
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  link TEXT NOT NULL DEFAULT '',
  dedupe_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_idx ON notifications (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at DESC);

-- Players an account follows. The Following strip on the homepage and the "a player you follow reached 99" notices
-- both read from this.
CREATE TABLE IF NOT EXISTS follows (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, player_id)
);
CREATE INDEX IF NOT EXISTS follows_player_idx ON follows (player_id);

-- The last record values we told a profile's owner about (see recordsNotify.service.js), so a new personal record can
-- be spotted after each snapshot. NULL until the first check, which only records the starting values.
ALTER TABLE players ADD COLUMN IF NOT EXISTS records_state JSONB;
-- The records already announced today ({ day, headlines: { recordKey: text } }), so a day's new records are one notice.
ALTER TABLE players ADD COLUMN IF NOT EXISTS records_day JSONB;

-- Browser data kept with the account so it follows the person to other devices: saved planner plans, the planner's
-- working goals, recent searches, and which congratulations were already sent or hidden. One JSON object, each key
-- { value, updatedAt } (see utils/userData.js for the shape and size limits).
ALTER TABLE users ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '{}'::jsonb;

-- What the owner of a claimed profile has added to it: a short bio, a "currently training" line, a few links, which
-- tabs to hide from visitors, and an uploaded picture. The picture is stored here (small, resized by the browser
-- before upload) because the host's disk does not survive a redeploy.
CREATE TABLE IF NOT EXISTS profile_pages (
  player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '',
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  hidden_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  avatar BYTEA,
  avatar_type TEXT,
  avatar_updated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The achievement an owner pins to the top of their profile (an achievement key such as "skill_level:Mining:99").
ALTER TABLE profile_pages ADD COLUMN IF NOT EXISTS pinned_achievement TEXT;

-- The kind of account the owner says this profile is: a build ('skiller', 'pure', 'zerker'; null or 'main' for none) and, for an ironman, which kind
-- ('standard', 'hardcore', 'ultimate', 'group'; null when it is not one). Shown as a small badge beside the name.
ALTER TABLE profile_pages ADD COLUMN IF NOT EXISTS build TEXT;
ALTER TABLE profile_pages ADD COLUMN IF NOT EXISTS iron_kind TEXT;

-- The colour theme the owner chose for their profile (a key from utils/profileThemes.js; null for the site's own colours).
ALTER TABLE profile_pages ADD COLUMN IF NOT EXISTS theme TEXT;

-- Public goals an owner sets on their profile ("99 Mining"), with a progress bar that moves as the profile's real XP
-- does. target_type is 'level' or 'xp'. start_xp is the skill's XP when the goal was set, reached_at is stamped the
-- first time the XP passes the target.
CREATE TABLE IF NOT EXISTS profile_goals (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  skill TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('level', 'xp')),
  target_value BIGINT NOT NULL,
  start_xp BIGINT NOT NULL DEFAULT 0,
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reached_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS profile_goals_player_idx ON profile_goals (player_id, created_at DESC);

-- A whole plan shown on a profile as its goal: the plan's skills become goals (from_plan, in plan order), and this row says
-- which of the owner's plans it is (the browser's plan id) and what it is called. One plan per profile.
ALTER TABLE profile_goals ADD COLUMN IF NOT EXISTS from_plan BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE profile_goals ADD COLUMN IF NOT EXISTS plan_pos INTEGER;
CREATE TABLE IF NOT EXISTS profile_plans (
  player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  name TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every plan shown on a profile (a profile can show several, each a card on its Goals tab). `plan` is the public copy of the whole plan (a cleaned snapshot,
-- { plan, summary, origin }, kept up to date while the plan is shown). show_full: visitors can open the full plan (route, steps, time). allow_use: visitors can
-- start their own plan from it. show_usage: the profile shows how many people use it and how many finished it. profile_plans above stays the one that is the
-- profile's goal (the first shown).
CREATE TABLE IF NOT EXISTS shown_plans (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  name TEXT NOT NULL,
  plan JSONB,
  show_full BOOLEAN NOT NULL DEFAULT true,
  allow_use BOOLEAN NOT NULL DEFAULT true,
  show_usage BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, plan_id)
);
-- Sharing is on unless the owner opts out: the first time this runs on a table created with the old "off" defaults, the shown plans (all of them recent and
-- never chosen, as the switches only just existed) are turned on and the defaults flipped, so later opt-outs are never undone by a restart.
DO $$
BEGIN
  IF (SELECT column_default FROM information_schema.columns WHERE table_name = 'shown_plans' AND column_name = 'show_full') = 'false' THEN
    UPDATE shown_plans SET show_full = true, allow_use = true, show_usage = true;
    ALTER TABLE shown_plans ALTER COLUMN show_full SET DEFAULT true;
    ALTER TABLE shown_plans ALTER COLUMN allow_use SET DEFAULT true;
    ALTER TABLE shown_plans ALTER COLUMN show_usage SET DEFAULT true;
  END IF;
END $$;
-- Plans that were on a profile before several could be shown are shown plans too.
INSERT INTO shown_plans (player_id, plan_id, name, updated_at) SELECT player_id, plan_id, name, updated_at FROM profile_plans ON CONFLICT DO NOTHING;

-- Who started their own plan from a shown plan, and who finished it. `who` is 'user:<id>' for a signed-in account or 'visitor:<id>' for a browser, one row each
-- per plan, so using it twice is one person. Counts only are shown, never the people. Removed with the shown plan.
CREATE TABLE IF NOT EXISTS plan_uses (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  who TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (player_id, plan_id, who)
);

-- The player a notification is about (its RSN), so the bell can show their picture. NULL when it is not about one
-- player, or when the person should stay anonymous.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS subject TEXT;

-- A saved plan an owner has chosen to make public. Plans are private until shared; a row here is the public copy (a cleaned
-- snapshot, so later edits only go public when the owner updates it). Turning sharing off deletes the row, which kills the
-- link, and sharing again makes a new link. mode is 'static' (just the plan) or 'live' (also shows the owner's progress from
-- their tracked XP). summary holds the owner's own estimates (hours, gp, days) for link previews.
CREATE TABLE IF NOT EXISTS shared_plans (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  name TEXT NOT NULL,
  rsn TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'static' CHECK (mode IN ('static', 'live')),
  plan JSONB NOT NULL,
  summary JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, plan_id)
);
CREATE INDEX IF NOT EXISTS shared_plans_user_idx ON shared_plans (user_id, updated_at DESC);

-- How much a public plan is used: plain counts per plan per day, nothing about who. A "view" is someone opening the link, a
-- "use" is someone starting their own plan from it. Removed together with the plan when sharing is turned off.
CREATE TABLE IF NOT EXISTS shared_plan_stats (
  share_id INTEGER NOT NULL REFERENCES shared_plans(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (share_id, day)
);

-- Daily counts of people sharing links and images from the site, and of visits that arrive through those links. Counts
-- only, never who: type 'share' keeps the method (link, image or social post) in `detail`; type 'visit' keeps where the
-- visitor came from (discord, x, reddit, direct ...). kind says what was shared (record, goal, plan ...); a visit of kind
-- 'site' is any first visit of the day, the yardstick for how many arrive through shared links.
CREATE TABLE IF NOT EXISTS share_stats (
  day DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('share', 'visit')),
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, type, kind, detail)
);

-- What was shared and visited through, per day: a player's name, a clan or plan name, a skill. Only for the owner's Sharing page.
-- Capped in the service so a script cannot fill it.
CREATE TABLE IF NOT EXISTS share_items (
  day DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('share', 'visit')),
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, type, kind, item)
);

-- The same items with how they were shared (type 'share': link, image or social) or where their visitors came from (type 'visit':
-- discord, x, reddit, direct ...), so the Sharing page can say which links brought people from where. Counting began when this was added.
CREATE TABLE IF NOT EXISTS share_item_detail (
  day DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('share', 'visit')),
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  detail TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, type, kind, item, detail)
);

-- The same counts an hour at a time, for the "24 hours" view of the owner's statistics. `item` is '' when there is none. Counts only,
-- never who; rows older than a few days are deleted (see jobs/purgeEvents.js).
CREATE TABLE IF NOT EXISTS share_hours (
  hour TIMESTAMPTZ NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('share', 'visit')),
  kind TEXT NOT NULL,
  item TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (hour, type, kind, item, detail)
);

-- Clans (a real clan, or a few friends) and the competitions they run. A clan is a set of tracked players; an account owns it. The
-- slug is the public page, the invite token is what lets someone join.
CREATE TABLE IF NOT EXISTS clans (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('unlisted', 'public')),
  invite_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clans_owner_idx ON clans (owner_user_id);
-- Every clan is listed on the Clans page now (the column is kept; nothing can set it to unlisted any more).
ALTER TABLE clans ALTER COLUMN visibility SET DEFAULT 'public';
-- Whether the invite link takes new join requests. The owner can switch it off (people already waiting stay answerable).
ALTER TABLE clans ADD COLUMN IF NOT EXISTS accepting_requests BOOLEAN NOT NULL DEFAULT true;
-- open_join: anyone who asks is let in at once, with no approval (the site's own weekly race clan). official: made and run by the site itself.
ALTER TABLE clans ADD COLUMN IF NOT EXISTS open_join BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS official BOOLEAN NOT NULL DEFAULT false;
UPDATE clans SET visibility = 'public' WHERE visibility <> 'public';
-- The in-game clan chat channel (up to 12 characters) and the world the clan meets on, both optional.
ALTER TABLE clans ADD COLUMN IF NOT EXISTS clan_chat TEXT NOT NULL DEFAULT '';
ALTER TABLE clans ADD COLUMN IF NOT EXISTS homeworld INTEGER;
-- From a Wise Old Man import: when the group was founded there, and its links (website, discord, twitter, youtube, twitch), each already checked to be an https link
-- to the right site.
ALTER TABLE clans ADD COLUMN IF NOT EXISTS founded_at TIMESTAMPTZ;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '{}';
-- What the clan asks of people who want to join: { items: [{ kind, name?, target }], enforce }. When `enforce` is on, a request from someone who does not
-- meet every item is turned away; otherwise the owner and moderators just see how each person measures up. See utils/joinRequirements.js.
ALTER TABLE clans ADD COLUMN IF NOT EXISTS join_requirements JSONB NOT NULL DEFAULT '{"items":[],"enforce":false}';

-- Members are players (RSNs). user_id is set when the account that owns that RSN (a verified claim) joined, which is what the
-- verified tick on the clan page means.
CREATE TABLE IF NOT EXISTS clan_members (
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('mod', 'member')),
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (clan_id, player_id)
);
CREATE INDEX IF NOT EXISTS clan_members_player_idx ON clan_members (player_id);
-- From a Wise Old Man import, as it was on the day of the import (not kept up to date): the clan's own rank name, the efficiency figures (EHP: hours of
-- efficient training, EHB: hours of efficient bossing), and the account type and build. joined_at is the date they joined the group there.
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS rank_title TEXT NOT NULL DEFAULT '';
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS ehp REAL;
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS ehb REAL;
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS account_type TEXT NOT NULL DEFAULT '';
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS build TEXT NOT NULL DEFAULT '';
ALTER TABLE clan_members ADD COLUMN IF NOT EXISTS wom_at TIMESTAMPTZ;

-- Someone who opened the invite link and asked to join. Only waiting requests are kept: approving one makes the player a member
-- and declining one removes it. user_id is the account that asked, when signed in (it earns the verified tick if it owns the RSN).
CREATE TABLE IF NOT EXISTS clan_join_requests (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clan_id, player_id)
);
CREATE INDEX IF NOT EXISTS clan_join_requests_clan_idx ON clan_join_requests (clan_id, created_at);

-- A competition: who gained the most XP (in one skill, or overall) between two moments. status moves scheduled, running, then
-- finished (or cancelled). results is the frozen final standing, written once when it finishes.
CREATE TABLE IF NOT EXISTS competitions (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('skill_xp', 'overall_xp')),
  skill TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'running', 'finished', 'cancelled')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  results JSONB
);
CREATE INDEX IF NOT EXISTS competitions_clan_idx ON competitions (clan_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS competitions_status_idx ON competitions (status, starts_at);

-- Each entrant's XP in the competition's metric at the start (taken from a fresh hiscores check when it begins, or when they
-- join late) and at the end. Gain is end minus start.
CREATE TABLE IF NOT EXISTS competition_members (
  competition_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  start_xp BIGINT,
  start_at TIMESTAMPTZ,
  end_xp BIGINT,
  end_at TIMESTAMPTZ,
  PRIMARY KEY (competition_id, player_id)
);
CREATE INDEX IF NOT EXISTS competition_members_player_idx ON competition_members (player_id);

-- The starting number of someone who left the clan while a competition was running, kept so that coming back puts the same start in place: the XP
-- gained since the competition began still counts (nothing is guessed again from a later snapshot).
CREATE TABLE IF NOT EXISTS competition_left (
  competition_id INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  start_xp BIGINT NOT NULL,
  start_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (competition_id, player_id)
);

-- A clan's Discord channel. The leader pastes a channel webhook; only its id and token are kept ("id/token", never the whole address, and never sent
-- back to the browser). guild/channel ids come from Discord when it is connected: the guild id is how the /clan commands know which clan a server
-- belongs to. discord_settings says what is posted; discord_error is shown to the owner when Discord stopped accepting the webhook.
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_webhook TEXT;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_webhook_name TEXT;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_guild_id TEXT;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_channel_id TEXT;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_settings JSONB NOT NULL DEFAULT '{"competitions":true,"milestones":true,"weekly":true}';
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_failures INTEGER NOT NULL DEFAULT 0;
ALTER TABLE clans ADD COLUMN IF NOT EXISTS discord_error TEXT;
CREATE INDEX IF NOT EXISTS clans_discord_guild_idx ON clans (discord_guild_id) WHERE discord_guild_id IS NOT NULL;

-- Things that happened in a clan, waiting to be posted to its Discord channel (a competition started or finished, a 99, the weekly recap). A job
-- posts them in a batch and sets posted_at. dedupe_key keeps one event from being written twice.
CREATE TABLE IF NOT EXISTS clan_events (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  dedupe_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  posted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS clan_events_dedupe_idx ON clan_events (clan_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS clan_events_waiting_idx ON clan_events (clan_id, id) WHERE posted_at IS NULL;

-- A clan's own calendar: events the owner or a moderator adds (a mass, a teaching session, a movie night). Competitions and bingos are shown on the
-- calendar from their own tables. tz is the time zone the event was planned in, so a weekly event stays at the same wall-clock time across daylight
-- saving. repeat_every is how many weeks apart a repeating event is (0 = once). skipped holds the start times (epoch milliseconds) of single
-- occurrences taken off a repeating event. remind_minutes is how long before the start the clan's Discord channel is reminded (0 = never).
CREATE TABLE IF NOT EXISTS clan_calendar_events (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'event',
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  tz TEXT NOT NULL DEFAULT 'UTC',
  repeat_every INTEGER NOT NULL DEFAULT 0 CHECK (repeat_every BETWEEN 0 AND 4),
  repeat_until TIMESTAMPTZ,
  skipped JSONB NOT NULL DEFAULT '[]',
  remind_minutes INTEGER NOT NULL DEFAULT 60 CHECK (remind_minutes BETWEEN 0 AND 10080),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clan_calendar_clan_idx ON clan_calendar_events (clan_id, starts_at);

-- Who says they are coming to an event, for one day of it (`starts_at` is that day's start, as the calendar writes it out). A member answers 'going' or
-- 'maybe'; no row means no answer. `player_id` is the member's player in this clan, so the list can name them.
CREATE TABLE IF NOT EXISTS clan_event_rsvps (
  event_id INTEGER NOT NULL REFERENCES clan_calendar_events(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
  answer TEXT NOT NULL CHECK (answer IN ('going', 'maybe')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, starts_at, user_id)
);
CREATE INDEX IF NOT EXISTS clan_event_rsvps_when_idx ON clan_event_rsvps (starts_at);

-- A clan being filled from a Wise Old Man group. The members still to add wait in `pending` ([{ rsn, role }]); a job adds them a few at a
-- time (each new name needs a hiscores check) and moves the ones it could not add, with the reason, to `skipped` ([{ name, reason }]).
CREATE TABLE IF NOT EXISTS clan_imports (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  wom_group_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'failed')),
  total INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  pending JSONB NOT NULL DEFAULT '[]',
  skipped JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS clan_imports_status_idx ON clan_imports (status, created_at);
CREATE INDEX IF NOT EXISTS clan_imports_clan_idx ON clan_imports (clan_id, created_at DESC);
CREATE INDEX IF NOT EXISTS clan_imports_user_idx ON clan_imports (user_id, created_at);

-- Who was the top XP gainer of each game day (the "Top gainer today" spotlight on Discover). One row per day; the row for
-- a day still in progress is rewritten as the lead changes, so it settles on the day's real winner (see topGainers.service.js).
CREATE TABLE IF NOT EXISTS daily_top_gainers (
  day DATE PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  xp BIGINT NOT NULL,
  top_skill TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS daily_top_gainers_player_idx ON daily_top_gainers (player_id, day);

-- Product events (button clicks, page features used), sent from the site's own track() calls. One row per event.
-- Privacy: no IP address, no user agent, no cookie or browser id. The only link to a person is account_id, set from the
-- signed-in session on the server (never trusted from the browser), and left empty for signed-out visitors and for anyone who
-- sends Do Not Track / Global Privacy Control. Deleting an account clears it (SET NULL). Old rows are purged (see jobs/purgeEvents.js).
CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  day DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  name TEXT NOT NULL,
  props JSONB NOT NULL DEFAULT '{}'::jsonb,
  account_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS events_name_day_idx ON events (name, day);
CREATE INDEX IF NOT EXISTS events_day_idx ON events (day);
CREATE INDEX IF NOT EXISTS events_account_idx ON events (account_id) WHERE account_id IS NOT NULL;

-- The moment of each event, and the random id a browser keeps (for 90 days) so one visitor's steps can be followed in order.
-- Rows from before this existed have neither. No id is kept for a browser that sends Do Not Track / Global Privacy Control.
ALTER TABLE events ADD COLUMN IF NOT EXISTS at TIMESTAMPTZ;
ALTER TABLE events ALTER COLUMN at SET DEFAULT now();
ALTER TABLE events ADD COLUMN IF NOT EXISTS visitor_id TEXT;
-- Statistics days run midnight to midnight Eastern time (see utils/statsDay.js), not UTC. New events take the Eastern day; rows
-- that have a moment are re-cut once (this only touches rows whose day differs, so it is a no-op after the first run). Rows from
-- before the moment was kept keep the UTC day they were counted under.
ALTER TABLE events ALTER COLUMN day SET DEFAULT ((now() AT TIME ZONE 'America/New_York')::date);
UPDATE events SET day = (at AT TIME ZONE 'America/New_York')::date
 WHERE at IS NOT NULL AND day <> (at AT TIME ZONE 'America/New_York')::date;
CREATE INDEX IF NOT EXISTS events_visitor_idx ON events (visitor_id, id) WHERE visitor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS events_at_idx ON events (at) WHERE at IS NOT NULL;
-- Which account a browser's id signed in as, so what the person did before signing in joins their account. Deleting the account
-- removes the link (and see deleteAccount, which also clears the id from the events).
CREATE TABLE IF NOT EXISTS visitor_links (
  visitor_id TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visitor_links_account_idx ON visitor_links (account_id);
-- The planner plans saved in the browser of a visitor who is not signed in, under their random visitor id, for the owner's Player
-- plans page. Replaced whenever the plans change; removed with the account they later sign in to, and after the retention period.
CREATE TABLE IF NOT EXISTS visitor_data (
  visitor_id TEXT PRIMARY KEY,
  plans JSONB NOT NULL DEFAULT '[]'::jsonb,
  planner JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Feedback sent from the form in the corner of the site. Every message is saved here first (so nothing is lost if the
-- email to the owner fails), then emailed. reply_email is only what the sender typed; account_id is set from the signed-in session.
CREATE TABLE IF NOT EXISTS feedback (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  reply_email TEXT,
  page TEXT,
  viewport TEXT,
  account_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  emailed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback (created_at DESC);
-- A "this plan looks wrong" report from the Smart Planner carries its answers and plan (no names), see utils/feedback.js cleanPlanContext.
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS context JSONB;

-- When the current leader of that day took the lead (kept while the same player stays on top), so "top gainer for 3 hours" can be shown.
ALTER TABLE daily_top_gainers ADD COLUMN IF NOT EXISTS lead_since TIMESTAMPTZ;
UPDATE daily_top_gainers SET lead_since = updated_at WHERE lead_since IS NULL AND day = (now() AT TIME ZONE 'utc')::date;

-- A reminder email to confirmed accounts that never claimed a player (see services/claimNudge.service.js).
--   claim_nudge_state: NULL = not emailed yet (the hourly job emails it about a day after the email was confirmed), 'sent', or
--     'legacy' = the account already existed when this shipped, so it is only emailed when the owner presses the button on User Management.
--   email_optout_at: the person used the unsubscribe link; unsub_token is what that link carries.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'claim_nudge_state') THEN
    ALTER TABLE users ADD COLUMN claim_nudge_state TEXT;
    UPDATE users SET claim_nudge_state = 'legacy' WHERE email_verified_at IS NOT NULL;
  END IF;
END $$;
ALTER TABLE users ADD COLUMN IF NOT EXISTS claim_nudge_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_optout_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS unsub_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_unsub_token_idx ON users (unsub_token) WHERE unsub_token IS NOT NULL;

-- A claim nobody finishes: 24 hours after it was opened the person is emailed, and the claim closes 48 hours after that email
-- (see services/claimExpiry.service.js). expiry_email_at marks a claim as handled; a closed one gets the status 'expired'.
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS expiry_email_at TIMESTAMPTZ;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profile_claims_status_check' AND pg_get_constraintdef(oid) NOT LIKE '%expired%') THEN
    ALTER TABLE profile_claims DROP CONSTRAINT profile_claims_status_check;
    ALTER TABLE profile_claims ADD CONSTRAINT profile_claims_status_check CHECK (status IN ('pending', 'verified', 'rejected', 'cancelled', 'revoked', 'expired'));
  END IF;
END $$;

-- Grand Exchange prices from the OSRS Wiki real-time price API (see services/ge.service.js and utils/ge.js). Items change rarely (refreshed
-- daily); ge_prices holds only the latest price of each item (refreshed every 5 minutes); ge_daily adds up each day's trades hour by hour so
-- price changes can be worked out (kept for the same time as events). Prices are BIGINT in case a price ever passes 2.1 billion.
CREATE TABLE IF NOT EXISTS ge_items (
  item_id INT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  examine TEXT NOT NULL DEFAULT '',
  members BOOLEAN NOT NULL DEFAULT false,
  buy_limit INT,
  value BIGINT,
  high_alch BIGINT,
  low_alch BIGINT,
  icon TEXT NOT NULL DEFAULT '',
  history_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ge_items_slug_idx ON ge_items (slug);

CREATE TABLE IF NOT EXISTS ge_prices (
  item_id INT PRIMARY KEY REFERENCES ge_items(item_id) ON DELETE CASCADE,
  high BIGINT,
  high_at TIMESTAMPTZ,
  low BIGINT,
  low_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per item per UTC day: sums of (average price x volume) and the volumes, added to every hour, so an average is sum / volume.
-- last_bucket is the newest hour added, so running an hour twice never counts it twice.
CREATE TABLE IF NOT EXISTS ge_daily (
  item_id INT NOT NULL REFERENCES ge_items(item_id) ON DELETE CASCADE,
  day DATE NOT NULL,
  high_sum BIGINT NOT NULL DEFAULT 0,
  high_vol BIGINT NOT NULL DEFAULT 0,
  low_sum BIGINT NOT NULL DEFAULT 0,
  low_vol BIGINT NOT NULL DEFAULT 0,
  last_bucket TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
  PRIMARY KEY (item_id, day)
);
CREATE INDEX IF NOT EXISTS ge_daily_day_idx ON ge_daily (day);

-- When the latest prices were last confirmed by the wiki (a refresh where nothing changed writes no price rows).
CREATE TABLE IF NOT EXISTS ge_status (
  id SMALLINT PRIMARY KEY DEFAULT 1,
  latest_at TIMESTAMPTZ
);

-- Who was sent which one-off announcement email (see services/announcements.service.js), so pressing send again, or after a restart part way
-- through, never emails anyone twice. email is lower case.
CREATE TABLE IF NOT EXISTS announcement_sends (
  key TEXT NOT NULL,
  email TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, email)
);

-- Announcements that have gone out: they cannot be sent again, and the owner's panel for them is put away.
CREATE TABLE IF NOT EXISTS announcement_done (
  key TEXT PRIMARY KEY,
  done_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Hardcore Worlds (released 4 Nov 2026). Every RSN can have a normal character and a Hardcore Worlds one, each with its own hiscores table, so a
-- Hardcore Worlds character is its own `players` row (same username, mode 'hardcore'). Everything that works by player id (snapshots, gains,
-- milestones, cards, records) then works for it unchanged; lists of players only show mode 'main' unless they ask for hardcore.
-- hardcore_status: 'active' while it is on the Hardcore Worlds hiscores, 'left' after it fell off (a Transfer). hardcore_misses counts checks in a
-- row where the table did not have it. hcw_checked_at (main rows) is when we last looked for a Hardcore Worlds character.
ALTER TABLE players ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'main';
ALTER TABLE players ADD COLUMN IF NOT EXISTS hardcore_status TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS hardcore_misses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS hardcore_miss_at TIMESTAMPTZ;
ALTER TABLE players ADD COLUMN IF NOT EXISTS hcw_checked_at TIMESTAMPTZ;
-- The new uniqueness first, so there is never a moment without it, then the old one (one row per name) goes.
CREATE UNIQUE INDEX IF NOT EXISTS players_username_mode_idx ON players (username, mode);
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_username_key;
CREATE INDEX IF NOT EXISTS players_mode_idx ON players (mode);

-- Which life of a Hardcore Worlds character a snapshot belongs to (a reset starts a new life; always 1 for a normal character).
ALTER TABLE snapshots ADD COLUMN IF NOT EXISTS life INTEGER NOT NULL DEFAULT 1;

-- What happened to a Hardcore Worlds character, worked out from its snapshots (the hiscores do not say): 'reset' = it started again from nothing,
-- 'left' = it fell off the table (a Transfer), 'joined' = it came back. life is the life the event ended (reset) or started. summary keeps what the
-- ended life had earned (top skills, milestones) because the milestones of a character are cleared when it starts again.
CREATE TABLE IF NOT EXISTS hardcore_events (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  life INTEGER NOT NULL DEFAULT 1,
  prev_level INTEGER,
  prev_xp BIGINT,
  new_level INTEGER,
  new_xp BIGINT,
  summary JSONB
);
CREATE INDEX IF NOT EXISTS hardcore_events_player_idx ON hardcore_events (player_id, occurred_at);

-- Snapshots saved while the hiscores had no overall row for an account (level 0, 0 xp) even though its skills had xp: fill the overall in
-- from the skills (see completeOverall in osrsHiscores.service.js). Only rows with an overall of 0 are touched, so it is safe to run again.
UPDATE snapshots s SET overall_xp = t.xp, overall_level = t.lvl
FROM (
  SELECT sn.id, sum(GREATEST((e.value->>'xp')::bigint, 0)) AS xp, sum(COALESCE((e.value->>'level')::int, 1)) AS lvl
  FROM snapshots sn, jsonb_each(sn.skills) e
  WHERE sn.overall_xp = 0
  GROUP BY sn.id
  HAVING sum(GREATEST((e.value->>'xp')::bigint, 0)) > 0
) t
WHERE s.id = t.id;

-- Campfires: who warmed their hands at a skill's fire on a game day, and what was said there (one of a few set phrases, one line per visitor
-- per fire). A visitor is a salted hash of the address, like cheers. player_id is set when a signed-in account with a claimed profile speaks.
CREATE TABLE IF NOT EXISTS campfire_warms (
  day DATE NOT NULL,
  skill TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (day, skill, visitor_hash)
);
CREATE TABLE IF NOT EXISTS campfire_says (
  day DATE NOT NULL,
  skill TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  phrase TEXT NOT NULL,
  player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (day, skill, visitor_hash)
);

-- How each finished day's campfires ended, one row per lit fire: its XP, how many were at it, and its Firekeeper (who put the most on it).
-- Written once, after 6 AM, from the snapshots; kept for good.
CREATE TABLE IF NOT EXISTS campfire_days (
  day DATE NOT NULL,
  skill TEXT NOT NULL,
  xp BIGINT NOT NULL,
  campers INTEGER NOT NULL,
  keeper_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
  keeper_gain BIGINT NOT NULL,
  PRIMARY KEY (day, skill)
);
CREATE INDEX IF NOT EXISTS campfire_days_keeper ON campfire_days (keeper_id, day);

-- What kind of account a character is, read from the ironman hiscores (see services/accountType.service.js): 'regular', 'ironman', 'hardcore' or
-- 'ultimate'. NULL until it has been looked at. Group ironmen have no table of their own, so those come only from what a profile's owner says.
ALTER TABLE players ADD COLUMN IF NOT EXISTS account_type TEXT;
ALTER TABLE players ADD COLUMN IF NOT EXISTS account_type_checked_at TIMESTAMPTZ;

-- Names a player used to have. When the owner of a claimed profile renames it, the old name is kept here so links, searches and saved names
-- that still use it find the profile under its new name (see services/playerAliases.service.js). One row per old name, kept for a year.
CREATE TABLE IF NOT EXISTS player_names (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS player_names_username_idx ON player_names (lower(username));
CREATE INDEX IF NOT EXISTS player_names_player_idx ON player_names (player_id, changed_at);

-- The site's own copies of the game's pictures (item icons, capes, boss icons), made the first time each is wanted
-- (see services/imageStore.service.js). key is '<kind>/<file name>'.
CREATE TABLE IF NOT EXISTS images (
  key TEXT PRIMARY KEY,
  bytes BYTEA NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The RuneLite plugin (see routes/runelite.routes.js). One sync key per account (only its hash is kept), and what each of the account's characters last
-- sent: quests, diaries and quest points. Private to the account. account_key is a hash of the game's account hash; changed_at moves only when the data does.
CREATE TABLE IF NOT EXISTS runelite_keys (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS runelite_characters (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  data JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, account_key)
);

-- When a character first synced, and what each sync since has changed (newest first, see utils/runeliteSync.js historyEntry).
ALTER TABLE runelite_characters ADD COLUMN IF NOT EXISTS first_synced_at TIMESTAMPTZ;
UPDATE runelite_characters SET first_synced_at = changed_at WHERE first_synced_at IS NULL;
ALTER TABLE runelite_characters ALTER COLUMN first_synced_at SET DEFAULT now();
ALTER TABLE runelite_characters ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Claiming a profile with the RuneLite plugin (see services/runeliteClaim.service.js): one row per attempt. xp is what the plugin read before
-- it was published, baseline what the hiscores showed at the time.
ALTER TABLE profile_claims ADD COLUMN IF NOT EXISTS method TEXT NOT NULL DEFAULT 'code';
CREATE TABLE IF NOT EXISTS runelite_claim_proofs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  account_key TEXT NOT NULL,
  xp JSONB NOT NULL,
  baseline JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'armed', 'verified', 'failed')),
  message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  armed_at TIMESTAMPTZ,
  checked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS runelite_claim_proofs_user_idx ON runelite_claim_proofs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS runelite_claim_proofs_player_idx ON runelite_claim_proofs (player_id, created_at DESC);

-- Each player's year in review boiled down to their title and XP, so a Wrapped can say where it stands ("More XP than 91% of players"). Refreshed
-- nightly (see jobs/wrappedStandings.js). persona is null for a player looked at who has not got enough of the year yet.
CREATE TABLE IF NOT EXISTS wrapped_standings (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  persona TEXT,
  total_xp BIGINT,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, year)
);

-- Each tracked account's total XP curve boiled down for finding account twins (utils/twin.js): the day (days since 1970) it first passed each XP mark,
-- null when that cannot be told. as_of is the newest reading it was worked out from. Built by the nightly job and, for one player, when they are looked up.
CREATE TABLE IF NOT EXISTS player_curves (
  player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  marks JSONB NOT NULL,
  first_day INTEGER NOT NULL,
  last_day INTEGER NOT NULL,
  total_xp BIGINT NOT NULL,
  as_of TIMESTAMPTZ NOT NULL,
  built_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The items a profile's owner is going after (the item goals page), shown on the profile's Goals tab when show is on. goals is the cleaned list the owner
-- sent ([{ id, addedAt, gotAt, startKc, kills }], ids from src/data/itemGoals.js); one row per profile, replaced whole each time.
CREATE TABLE IF NOT EXISTS profile_item_goals (
  player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  show BOOLEAN NOT NULL DEFAULT false,
  goals JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The site's built files (/assets/...), gzipped, from recent deploys (utils/buildAssets.js), so that during a deploy either server can serve the other's.
-- seen_at is when a starting server last had the file; rows not seen for a few days are removed.
CREATE TABLE IF NOT EXISTS build_assets (
  name TEXT PRIMARY KEY,
  body BYTEA NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Which player each Discord user linked with the bot's /me set, so its commands work without typing a name. Only the Discord user id is kept.
CREATE TABLE IF NOT EXISTS discord_links (
  discord_user_id TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- How the Discord bot is used, for the owner's statistics: a tally of uses a day per command and server (guild_id is '' in a DM), and which people
-- used it, kept only as a short one-way code (never the Discord user id) so the page can say how many different people there were.
CREATE TABLE IF NOT EXISTS discord_usage (
  day DATE NOT NULL,
  command TEXT NOT NULL,
  guild_id TEXT NOT NULL DEFAULT '',
  uses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, command, guild_id)
);
CREATE TABLE IF NOT EXISTS discord_usage_people (
  day DATE NOT NULL,
  guild_id TEXT NOT NULL DEFAULT '',
  person TEXT NOT NULL,
  PRIMARY KEY (day, guild_id, person)
);
-- How each command went, added to the same daily tally: answered (timed counts those that finished), could not help (sorries: an unknown player, no numbers yet),
-- went wrong on our side (errors), took longer than a few seconds (slow), and the time taken in total (ms_total) so an average can be shown.
ALTER TABLE discord_usage ADD COLUMN IF NOT EXISTS timed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE discord_usage ADD COLUMN IF NOT EXISTS sorries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE discord_usage ADD COLUMN IF NOT EXISTS errors INTEGER NOT NULL DEFAULT 0;
ALTER TABLE discord_usage ADD COLUMN IF NOT EXISTS slow INTEGER NOT NULL DEFAULT 0;
ALTER TABLE discord_usage ADD COLUMN IF NOT EXISTS ms_total BIGINT NOT NULL DEFAULT 0;
-- Which players the bot was asked about, a tally a day per player. A player's name is public (it is on the hiscores); nothing says who asked.
CREATE TABLE IF NOT EXISTS discord_player_lookups (
  day DATE NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  uses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, player_id)
);

-- Competitions can also be about a hiscores activity (a boss's kills, a clue tier, a minigame): the metric 'activity', with the activity's name in `skill`.
ALTER TABLE competitions DROP CONSTRAINT IF EXISTS competitions_metric_check;
ALTER TABLE competitions ADD CONSTRAINT competitions_metric_check CHECK (metric IN ('skill_xp', 'overall_xp', 'activity'));

-- Clan bingo: a square board of tiles, played by teams (solo is teams of one). Auto tiles count boss kills / clue scores, skill XP or a level reached
-- from the hiscores between the start and the end; manual tiles (drops, pets) are ticked by a leader. status moves scheduled, running, finished
-- (or cancelled); results is the frozen final ranking, written once. See services/bingo.service.js.
CREATE TABLE IF NOT EXISTS bingo_events (
  id SERIAL PRIMARY KEY,
  clan_id INTEGER NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('team', 'solo')),
  size INTEGER NOT NULL CHECK (size BETWEEN 3 AND 7),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'running', 'finished', 'cancelled')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  results JSONB
);
CREATE INDEX IF NOT EXISTS bingo_events_clan_idx ON bingo_events (clan_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS bingo_events_status_idx ON bingo_events (status, starts_at);

-- kind: activity (name = hiscores activity, target = score gained), skill_xp (name = skill, target = XP gained), skill_level (name = skill, target =
-- level), manual (note = what to do), free (the free centre square, always done).
CREATE TABLE IF NOT EXISTS bingo_tiles (
  id SERIAL PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES bingo_events(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('activity', 'skill_xp', 'skill_level', 'manual', 'free')),
  name TEXT NOT NULL DEFAULT '',
  target BIGINT NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  UNIQUE (event_id, position)
);

CREATE TABLE IF NOT EXISTS bingo_teams (
  id SERIAL PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES bingo_events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  colour TEXT NOT NULL DEFAULT '#d4a935'
);
CREATE INDEX IF NOT EXISTS bingo_teams_event_idx ON bingo_teams (event_id);

-- baseline: the numbers the board needs at the member's start ({ skills: { Mining: xp }, levels: { Mining: 80 }, activities: { Zulrah: 12 } }), taken
-- from a fresh hiscores check when the event begins (or when they are added). null until it has been taken.
CREATE TABLE IF NOT EXISTS bingo_team_members (
  event_id INTEGER NOT NULL REFERENCES bingo_events(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES bingo_teams(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  baseline JSONB,
  start_at TIMESTAMPTZ,
  PRIMARY KEY (event_id, player_id)
);
CREATE INDEX IF NOT EXISTS bingo_team_members_team_idx ON bingo_team_members (team_id);

-- One row per team and tile once there is progress. done_at is set once; auto counting never clears it. source is 'manual' for a leader's tick.
CREATE TABLE IF NOT EXISTS bingo_progress (
  tile_id INTEGER NOT NULL REFERENCES bingo_tiles(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES bingo_teams(id) ON DELETE CASCADE,
  progress BIGINT NOT NULL DEFAULT 0,
  done_at TIMESTAMPTZ,
  done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'auto' CHECK (source IN ('auto', 'manual')),
  proof TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (tile_id, team_id)
);

-- What the worker service knows that the web service cannot see for itself (for example the history imports it is running), refreshed every few seconds.
CREATE TABLE IF NOT EXISTS worker_state (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A clan's Activity tab (the feed and the records) is worked out in the background and kept here, so opening a clan never waits for the calculation.
CREATE TABLE IF NOT EXISTS clan_activity_cache (
  clan_id     INTEGER PRIMARY KEY REFERENCES clans(id) ON DELETE CASCADE,
  value       JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Who brought whom. A visitor who arrived through a claimed player's invite (or challenge) link and then signed up is recorded here, one row per
-- new account (the first link wins). claimed_at is when that account's profile claim first became verified, which is when the two accounts follow
-- each other; unlinked_at is when either of them undid that. See friends.service.js.
CREATE TABLE IF NOT EXISTS friend_invites (
  invitee_user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  inviter_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source          TEXT NOT NULL DEFAULT 'invite' CHECK (source IN ('invite', 'challenge')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at      TIMESTAMPTZ,
  unlinked_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS friend_invites_inviter_idx ON friend_invites (inviter_user_id, created_at DESC);

-- A friend request from one claimed player's account to another's. Accepting makes the two accounts friends (see friends.service.js).
-- One row per ordered pair; a declined one is kept so the same person cannot send the request again straight away.
CREATE TABLE IF NOT EXISTS friend_requests (
  id           SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at   TIMESTAMPTZ,
  UNIQUE (from_user_id, to_user_id)
);
CREATE INDEX IF NOT EXISTS friend_requests_to_idx ON friend_requests (to_user_id, status);
-- Which of the sender's profiles the request was sent as (an account can own several), so the person asked sees the name the sender is playing as.
ALTER TABLE friend_requests ADD COLUMN IF NOT EXISTS from_player_id INTEGER REFERENCES players(id) ON DELETE SET NULL;

-- Who is friends with whom: one row per pair of accounts, the smaller user id first. A friendship is made only by accepting a friend request or by
-- joining through an invite link; following each other does not make one. The first time this table is created, the friends that already exist
-- (an invite that linked two accounts, an accepted request) are carried over, so nobody loses a friend; after that it is never filled in again.
DO $$
BEGIN
  IF to_regclass('public.friendships') IS NULL THEN
    CREATE TABLE friendships (
      user_a     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_a, user_b),
      CHECK (user_a < user_b)
    );
    INSERT INTO friendships (user_a, user_b)
      SELECT DISTINCT LEAST(a, b), GREATEST(a, b) FROM (
        SELECT invitee_user_id AS a, inviter_user_id AS b FROM friend_invites WHERE claimed_at IS NOT NULL AND unlinked_at IS NULL
        UNION ALL
        SELECT from_user_id, to_user_id FROM friend_requests WHERE status = 'accepted'
      ) pairs
      WHERE a <> b
        AND EXISTS (SELECT 1 FROM follows f JOIN profile_claims c ON c.player_id = f.player_id AND c.status = 'verified' WHERE f.user_id = a AND c.user_id = b)
        AND EXISTS (SELECT 1 FROM follows f JOIN profile_claims c ON c.player_id = f.player_id AND c.status = 'verified' WHERE f.user_id = b AND c.user_id = a)
      ON CONFLICT DO NOTHING;
    CREATE INDEX friendships_b_idx ON friendships (user_b);
  END IF;
END $$;

-- A snapshot saved after the player could not be tracked for days (off the hiscores, most likely a name change): when it was last seen before. The XP between that
-- point and this snapshot was gained at some unknown time, so daily totals skip that jump and the days in between show as unavailable.
ALTER TABLE snapshots ADD COLUMN IF NOT EXISTS gap_from TIMESTAMPTZ;
-- Profiles renamed before this existed: the first snapshot under the new name, when it came more than a day and a half after the one before it.
UPDATE snapshots s SET gap_from = g.prev_at
FROM (
  SELECT DISTINCT ON (pn.id) s2.id, (SELECT max(x.captured_at) FROM snapshots x WHERE x.player_id = s2.player_id AND x.captured_at < s2.captured_at) AS prev_at, s2.captured_at
  FROM player_names pn JOIN snapshots s2 ON s2.player_id = pn.player_id AND s2.captured_at >= pn.changed_at
  ORDER BY pn.id, s2.captured_at
) g
WHERE s.id = g.id AND s.gap_from IS NULL AND g.prev_at IS NOT NULL AND g.captured_at - g.prev_at > interval '36 hours';

-- Player Management (site owner only): a profile whose new name could not be verified after a name change is set aside here, out of the main list, to be
-- reviewed and corrected by hand. Cleared when the profile is found on the hiscores again or its name is changed.
ALTER TABLE players ADD COLUMN IF NOT EXISTS nf_marked_at TIMESTAMPTZ;
ALTER TABLE players ADD COLUMN IF NOT EXISTS nf_marked_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS players_nf_marked_idx ON players (nf_marked_at) WHERE nf_marked_at IS NOT NULL;
