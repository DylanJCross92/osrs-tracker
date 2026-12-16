# TickGains

Connects Old School RuneScape to [TickGains](https://tickgains.com), a free XP tracker and planner.

## What it does

- **Quests and achievement diaries** tick themselves off on TickGains as you finish them, so the planner knows what you can do next.
- **Farm and bird house timers** start by themselves when you plant a crop or fill a bird house, and show up on TickGains on any device.
- **Your stats update when you log out**, without waiting for the next hiscores check.
- **Claim your profile** from inside the game by typing `::tickgains claim`.

## Setup

1. Make a free account at [tickgains.com](https://tickgains.com).
2. Go to **My account > RuneLite** and create a sync key.
3. In RuneLite, open the TickGains plugin's settings, turn on **Sync to TickGains** and paste the key into **Sync key**.
4. Log in to the game. Your character appears on TickGains within a minute.

## Settings

| Setting | Default | |
| --- | --- | --- |
| Sync to TickGains | Off | Nothing is sent until you turn this on. |
| Sync key | Empty | The key from your TickGains account. You can replace or delete it there at any time. |
| Update stats when I log out | On | Tells TickGains when you log out or hop worlds. |
| Farm and bird house timers | On | Starts a timer when you plant a crop or fill a bird house. |
| Chat messages | On | Says in the chatbox when something has synced. |

## What is sent

Everything goes to `https://tickgains.com` over HTTPS, and only while **Sync to TickGains** is on.

| When | What |
| --- | --- |
| You log in, and when a quest or diary changes | Character name, account type, RuneLite's account ID for the character, quest states, quest points, completed diary tiers |
| You log out or hop worlds | That you logged out |
| You plant a crop or fill a bird house | The name of the seed or sapling, or that a bird house was filled |
| You type `::tickgains claim` | Character name and your XP in each skill |

It never sends your login details, chat, bank, inventory, gear, location, or anything about other players. Nothing is sent from seasonal, Deadman, Fresh Start, tournament, beta, speedrunning or PvP Arena worlds.

You can delete a synced character, or everything, from **My account > RuneLite**. See the [privacy policy](https://tickgains.com/privacy).

## Claiming your profile

Your XP only reaches the hiscores when you log out, so only you know it before then. That is how TickGains knows a profile is yours:

1. Gain a little XP, then type `::tickgains claim`.
2. Stand still for two minutes.
3. Log out when the plugin tells you to.
4. When the hiscores update to match, the profile is yours.

## Support

Message us from [tickgains.com/contact](https://tickgains.com/contact) or open an issue here.
