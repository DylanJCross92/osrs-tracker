# Submitting TickGains to the RuneLite Plugin Hub

This file stays here. `export.sh` does not copy it into the public repo.

## Before opening the pull request

- [ ] Test in game: quest sync, a farm timer, a bird house timer, stats after logging out, `::tickgains claim`
- [ ] Deploy the site, so the plugin has something to talk to on tickgains.com
- [ ] Add the plugin to the privacy policy (the README links to it)
- [ ] Decide when the RuneLite tab opens to everyone. It has to be open by the time RuneLite merges, or people install the plugin and can't get a sync key

## 1. The public repo

1. On github.com, create an empty **public** repo called `tickgains-runelite-plugin` (no README, no license, no .gitignore).
2. Export the plugin into a folder of its own and push it:

```bash
./export.sh ~/Downloads/tickgains-runelite-plugin
cd ~/Downloads/tickgains-runelite-plugin
git init
git symbolic-ref HEAD refs/heads/master
git add .
git commit -m "TickGains 1.0"
git remote add origin https://github.com/DylanJCross92/tickgains-runelite-plugin.git
git push -u origin master
git rev-parse HEAD
```

The last line prints the 40-character commit hash for the next part.

Commits carry the name and email from your git settings, and this repo is public. Check `git config user.email` first if you don't want that address on it.

## 2. The pull request

1. Fork https://github.com/runelite/plugin-hub and make a branch called `tickgains`.
2. Add one file, `plugins/tickgains`, with these two lines (nothing else in the PR):

```
repository=https://github.com/DylanJCross92/tickgains-runelite-plugin.git
commit=c700d75f99036d0a6b58f0d86a3cd9ff05dcf153
```

3. Open the pull request against `runelite/plugin-hub` with the text below.

### Title

```
Add TickGains
```

### Description

```
TickGains (https://tickgains.com) is a free OSRS XP tracker and planner. This plugin connects a player's own character to their TickGains account.

Features:
- Syncs quest states and completed achievement diary tiers
- Starts a timer on the site when the player plants a crop or fills a bird house
- Tells the site when the player logs out, so it can fetch their new hiscores
- `::tickgains claim` lets a player prove a TickGains profile is theirs (the site will switch this on for everyone at launch; until then the command replies that claiming is not open yet)

Notes for review:
- Enabled by default, as Plugin Hub plugins should be, but it does nothing until set up. Nothing is sent until the player turns on "Sync to TickGains", which shows the third-party server warning, and pastes in a sync key from their account.
- All requests go to https://tickgains.com using the injected OkHttpClient. There is no other network access.
- State is checked about every 30 seconds and only sent when it has changed.
- XP is only sent when the player types `::tickgains claim`.
- No data about other players is read or sent. Nothing is sent from seasonal, Deadman or other temporary worlds.
- No menu changes and no automated input. MenuOptionClicked is only read, to notice a seed being used on a farming patch.
- No third-party dependencies.

To try it: create a free account at https://tickgains.com, then open https://tickgains.com/account?tab=runelite to get a sync key.
```

## If they ask for changes

Fix it in `runelite-plugin/`, run `./export.sh ~/Downloads/tickgains-runelite-plugin`, commit and push there, then change the `commit=` line in the same pull request to the new hash.

## Updating the plugin later

Same thing, but in a new pull request.
