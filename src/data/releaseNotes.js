// What changed on TickGains, by the day it was released, newest first. Only days with something to say are listed, and only what a visitor
// would notice (not behind-the-scenes work).
//
// To add a day: put a new entry at the top with the date as YYYY-MM-DD and one line per change.
//   new       something you could not do before
//   improved  something that works better or looks better
//   fixed     something that was wrong and is now right
// Write for visitors, plainly, one sentence each.
export const KINDS = { new: 'New', improved: 'Improved', fixed: 'Fixed' }

export const RELEASE_NOTES = [
  {
    date: '2026-12-17',
    items: [
      { kind: 'new', text: 'Account twin now tells you if the two of you play the same way (skiller, all-rounder or fighter), whether your first 99 was in the same skill, and who else plays like you.' },
      { kind: 'improved', text: 'The Account twin share picture is much fuller: both faces, the two XP curves laid on top of each other, your play styles, and a line to find your own twin.' },
      { kind: 'improved', text: 'The Account twin share picture now says what you are (twins, cousins, evil twin) and shows where the two of you are most alike and most different. Share it from one window, as a post, a square or a Story.' },
      { kind: 'new', text: 'Account twin gives each account a personality, such as The Rooftop Resident or The Slayer Addict, with the numbers behind it.' },
      { kind: 'new', text: 'Account twin has a scored showdown: fastest first 99, fastest to 10M XP, most balanced skills and biggest XP day. Each round is left out when there is not enough history.' },
      { kind: 'new', text: 'More ways to match: find your skill twin (the same skills), your evil twin (the opposite way) and your future self (a few months ahead of you), or type a friend\'s name to compare.' },
      { kind: 'improved', text: 'The Account twin race starts both accounts on their first tracked day so the older one does not win by default, with play, pause, speed and restart. The Gielinor Prophecy can send what your twin did next to the planner.' },
      { kind: 'improved', text: 'Account twin says how reliable a match is, and says so plainly when there is not enough history.' },
    ],
  },
  {
    date: '2026-12-16',
    items: [
      { kind: 'new', text: 'Account twin: find the player whose XP grew along the same curve as yours, race the two of you through your history, see the milestones you hit in the same order, and peek at what they did next. Open it from the Discover menu or the Twin button on any profile.' },
      { kind: 'improved', text: 'The RuneLite page shows ::tickgains claim as a command you type in the game chat.' },
      { kind: 'new', text: 'Challenge a friend from the end of your Wrapped: they type their name and see both of your years side by side, with a winner.' },
      { kind: 'new', text: 'Your Wrapped can show where your year stands, such as more XP than 91% of players on TickGains, or how rare your player title is.' },
      { kind: 'new', text: 'Share your Wrapped as a Story-sized picture for Instagram, TikTok and Snap, and on a phone send the picture straight to another app.' },
      { kind: 'improved', text: 'A link to your Wrapped shows a wide preview with your name, title and XP, instead of a cropped picture.' },
      { kind: 'improved', text: 'The window for claiming a profile is much shorter and fits on one screen, with the time you will be online as an optional extra.' },
    ],
  },
  {
    date: '2026-12-15',
    items: [
      { kind: 'new', text: 'Method comparisons: put two ways to train a skill side by side, such as Chaos Altar vs Gilded Altar or Wintertodt vs burning logs, with XP an hour, gp, effort and requirements at every level, plus which is quicker for your own account. Find them under Plan guides and filter by skill.' },
      { kind: 'improved', text: 'Training method pages now link to the comparisons they appear in.' },
      { kind: 'new', text: 'Three new rankings under Plan guides: the fastest 99s, the cheapest 99s and most profitable skills, and the milestones of an account from total level 1,250 to a max cape.' },
      { kind: 'improved', text: 'The max cape plan is now the Max Cape Calculator, and training method pages have clearer titles.' },
    ],
  },
  {
    date: '2026-12-14',
    items: [
      { kind: 'improved', text: 'Leaderboards are one list from first to last, with the leader crowned at the top and the player search moved above it.' },
      { kind: 'new', text: 'In the planner, open What\u2019s next between two dates to see the day you should reach each level on the way.' },
      { kind: 'improved', text: 'Plan pictures are clearer: the estimated net cost or profit in gp, a skill breakdown, and a note on what the time leaves out.' },
      { kind: 'fixed', text: 'A plan picture is titled with the plan\u2019s name, such as Max your account, instead of Shared plan, and a plan you have not saved keeps its name when you reload.' },
      { kind: 'fixed', text: 'A plan\u2019s XP to gain now includes the Hitpoints XP that comes with its combat training, which maxing plans were leaving out.' },
      { kind: 'improved', text: 'Sharing a big plan now makes a one-screen picture with every skill, its time and its main method, instead of a long list that left most skills off.' },
      { kind: 'fixed', text: 'The planner\u2019s Fastest route was checked against the wiki: Prayer uses dragon bones on a gilded altar from level 1, and Farming uses farming runs instead of hours of Tithe Farm.' },
      { kind: 'fixed', text: 'Fastest now chins on long fuse for Defence, takes the fast route of the Prison of R\u00e6un, and stops picking drift nets, which split their XP between two skills.' },
      { kind: 'improved', text: 'Lava runes, Sailing, 2-tick harpooning, blackjacking and the Brimhaven Arena have up to date XP rates, and Sepulchre floor 3 has been added.' },
      { kind: 'new', text: 'Press See more 99s on Discover to see everyone who has earned one recently, not just the latest few.' },
    ],
  },
  {
    date: '2026-12-13',
    items: [
      { kind: 'new', text: 'When you have notifications, their number shows in your browser tab, so you can see it from another tab.' },
      { kind: 'new', text: 'Training method pages now work out your own time, XP and gp, say what else you could be doing at your level, and open that plan in the Account Planner in one press.' },
      { kind: 'new', text: 'Plan guides can load your account to show how far along you are, what is left in each skill and which methods get you there.' },
      { kind: 'new', text: 'The XP table now works out how much XP you still need, marks your level in the table and can start a plan from there.' },
      { kind: 'improved', text: 'Each skill\'s methods page picks the fastest, easiest and most profitable options, and its table can be sorted and filtered.' },
      { kind: 'improved', text: 'The training methods page can be searched, and has lists of AFK, fastest, money making and ironman friendly methods.' },
      { kind: 'fixed', text: 'A highlighted word was invisible in the headings of the calculators, plan guides and XP table.' },
      { kind: 'improved', text: 'Each skill calculator now opens with how long 99 takes, the time left from common levels and a table of every training method.' },
      { kind: 'improved', text: 'Item pages now answer common questions about the price, buy limit, flipping and high alch, and lead on to similar items.' },
      { kind: 'fixed', text: 'The champion cards on Discover no longer grow taller on Today than on the other periods, or to fit the party button on a phone.' },
    ],
  },
  {
    date: '2026-12-12',
    items: [
      { kind: 'improved', text: 'Profiles show total level, total XP and rank as three clear figures straight under the followers, with the exact XP and rank when you point at them.' },
      { kind: 'improved', text: 'Profiles on a phone take far less room: the tabs fit in two short rows, and total level, XP, rank and everything under them line up below the picture.' },
      { kind: 'new', text: 'On a wide screen the top of a profile shows its goal in full, in the skill\'s own colour: the level it started at, the level now, the goal and the target date. Press it to open your goals.' },
      { kind: 'new', text: 'Your ranks on Discover can be pressed: each opens the leaderboard at your place, so you can see who is ahead of you.' },
      { kind: 'improved', text: 'The week\'s XP chart is gone from the top of profiles, because This week just below shows the same days and total.' },
      { kind: 'improved', text: 'The Home back link is gone from the top of profiles, so they start with less above them. The logo and Home in the menu still take you there.' },
      { kind: 'improved', text: 'The Updated line under the picture is gone from profiles. A profile still checks the hiscores each time you open it.' },
      { kind: 'fixed', text: 'A plan with only a little XP gained could say it was thousands of months behind, and squash its chart into one line. A pace that slow is no longer used, so the plan goes by its own schedule until there is more to go on.' },
      { kind: 'improved', text: 'You can now choose your profile theme inside Customize, from the ones you have unlocked.' },
      { kind: 'new', text: 'Press the goal on a profile to see how to get there: the methods from the current level, the ones used on the way up, when levels were reached and what comes next. Anyone can use the goal as their own.' },
      { kind: 'improved', text: 'Profiles no longer have a Links section.' },
      { kind: 'improved', text: 'The dashboard no longer shows the "Since you were last here" line above your week.' },
      { kind: 'fixed', text: 'In Wrapped, long skill names on the new 99s slide ran into their dates. Each date now sits under its skill.' },
      { kind: 'fixed', text: 'On a phone, a theme\'s skill cape or campfire and its decorations no longer crowd the top of a profile.' },
    ],
  },
  {
    date: '2026-12-11',
    items: [
      { kind: 'new', text: 'The All quests tab is now a quest log: your quest points and quests done at the top, quest names coloured green when done, yellow when you can start them and red when they are not ready, one list with every sort, and a Filters panel (type, difficulty, length, the skill it gives XP in, and whether it opens a training method). Search just narrows the list, and a quest opens its details right under it.' },
      { kind: 'new', text: 'Ticking a quest done now ticks every quest it needs first, and un-ticking one clears every quest that needs it, with a note saying which. The quests a quest needs are shown as tiles, each saying what it needs itself.' },
      { kind: 'new', text: 'Quest goals: add as many as you like on the Next up tab. Each is a row that opens into its whole route, in order, and there is a Quest cape goal that covers every quest, easiest first. A one-click "every quest and miniquest" in set-up ticks the whole list of 213.' },
      { kind: 'improved', text: 'Plan these levels opens a skill-by-skill plan over the page (levels, XP and hours) instead of taking you away. Levels in quest details read as your level over the level needed, and a quest shows what it gives you.' },
      { kind: 'improved', text: 'The Do these next cards open that quest\'s details when you tap anywhere on them, and the four popular quests are the same size with the same three lines.' },
      { kind: 'improved', text: 'The achievement diary cape circles show how far each region is: yellow and part-filled while you work on it, solid green once its Elite tier is done.' },
      { kind: 'improved', text: 'Discover: the top of the page loads first, with your picture, name and rank beside the title. News that happens while you watch drops into Just happened, other recent players take a turn between news, and the tracked total shows how many players were added today. New 99s have a Share button for the level 99 card.' },
      { kind: 'improved', text: 'Opening today\'s recap before any XP is in shows how far behind a usual day you are by now, the same as hovering today\'s bar. With nothing gained yet, your rank for the week or month shows instead, and says so.' },
      { kind: 'improved', text: 'Share pictures are no longer snowed (the site still is), and every page loads about half the code it did, so pages open faster.' },
      { kind: 'fixed', text: 'The Join the Discord buttons showed Invite Invalid because the old invite had expired. They now use one that never expires.' },
      { kind: 'fixed', text: 'While Guthix Sleeps no longer asks for 99 Attack and 99 Strength: it needs 130 between them, or 99 in either, to enter the Warriors\' Guild.' },
    ],
  },
  {
    date: '2026-12-10',
    items: [
      { kind: 'new', text: 'The new Discover: the top three on a podium, a Just happened line, fresh 99s as capes that open the road to 99, campfires with the players gathered round them, standout Wrapped years that open that player\'s Wrapped, and your rank and the site\'s figures in one panel.' },
      { kind: 'new', text: 'Following is one compact list ranked by the week\'s XP, with an activity feed of milestones, reached goals, boss kills and biggest days. Press the 🎉 on any line to congratulate; a claimed profile\'s owner is told.' },
      { kind: 'new', text: 'Winter: from 1 December to 5 January every profile picture wears a cap of snow. A link in the footer turns it off.' },
      { kind: 'improved', text: 'The Wrapped page shows real example slides and every player title, the how-it-works part moves to the bottom so the slides come first, and a story that ends says where to go next. A story that fails to load says so and offers another try.' },
      { kind: 'improved', text: 'In any player name box, the rest of the best match shows in grey and Tab or the right arrow fills it in.' },
      { kind: 'improved', text: 'A claimed player\'s theme now rings their picture in Following, Compare and the clan pages, and colours their share images.' },
      { kind: 'improved', text: 'The notification bell follows within 15 seconds while the tab is in view, and straight away when you come back to the window.' },
      { kind: 'improved', text: 'Discover\'s 99s, gains and milestones filters look further back, so they are rarely empty. The dashboard has clearer day dividers in the activity feed, and Browse GE prices and All achievements sit at the foot of their cards.' },
      { kind: 'fixed', text: 'A congratulation counts once for each person, where one person could count several times before. The watchlist\'s price graphs are back, and its rows no longer carry a big blank gap.' },
    ],
  },
  {
    date: '2026-12-09',
    items: [
      { kind: 'improved', text: 'The item tool tabs show their text in full and have one panel each with nothing boxed inside, and a long goal name no longer makes the page scroll sideways.' },
    ],
  },
  {
    date: '2026-12-08',
    items: [
      { kind: 'new', text: 'Skill guide maps: a map of every Farming patch and every Agility course, with the ones you can use now lit up for your level and quests. Pick a player or slide the level, tap a spot to see what it needs and how to get there, and follow a suggested farm run in order. Find it under Plan, or from a method in the planner.' },
      { kind: 'improved', text: 'Farming runs: every patch offers the most runs a day its crop allows, most frequent first, and the XP a day stays big and in view while you scroll.' },
    ],
  },
  {
    date: '2026-12-02',
    items: [
      { kind: 'fixed', text: 'Wrapped no longer says there is not enough to look back on for a player whose Wise Old Man history was still coming in: it waits for the history and then opens. History that was only tracked now and then now counts too, for the totals, skills, levels, 99s and months (the best day and streak only appear when the days are known).' },
      { kind: 'new', text: 'A Wrapped page you can send to anyone: tickgains.com/wrapped. Type a name and the story opens. If TickGains has not seen that player before, it starts tracking them and pulls their history from Wise Old Man when it was tracked regularly.' },
      { kind: 'improved', text: 'The first Wrapped slide is bigger and more inviting, the share window sits centred over the story, and the Wrapped button on a profile is gold and fits on a phone.' },
      { kind: 'new', text: 'TickGains Wrapped: your year in review, opened over the page from your profile or dashboard. It plays itself, about seven seconds a slide, with the bar at the top filling to show when the next one comes. It tells your XP, your skill of the year, your biggest day, your longest streak and the levels you gained, with a celebration slide for each 99 and one for the milestones you passed, and the player type your year earned. If Wise Old Man tracked you daily before you joined, that history counts too. Every slide has a picture you can save, copy or post.' },
      { kind: 'improved', text: 'On a phone the profile tabs are buttons you can see all at once, the account and competition tabs share the width, and no tab bar scrolls up and down any more.' },
    ],
  },
  {
    date: '2026-11-26',
    items: [
      { kind: 'improved', text: 'Or build your own in the planner now opens the same plan page as the ready-made plans, with the skill\'s editor open, instead of a separate window. In the Smart Planner, Show my plan takes you to that page too.' },
      { kind: 'new', text: 'In a plan you can say how you trained the levels already passed (rooftops, the Sepulchre, the pyramid) and the levels left carry on the same way, with the fastest way one tap away. The plan also shows what the levels you have trained made.' },
      { kind: 'new', text: 'A plan for a player whose stats look like a skiller, pure or zerker offers to plan as that build.' },
      { kind: 'improved', text: 'Discover shows how many players were active in the last 24 hours, and Recent achievements lists only ones TickGains saw happen, in two columns.' },
      { kind: 'improved', text: 'Editing a skill in a plan is laid out as steps: set your goal (with quick goals), choose your training style, see the route it makes with the time, cost and XP, and optimise it with quest shortcuts, requirements and a comparison that open in place. Cancel changes and Save goal stay in view.' },
      { kind: 'improved', text: 'Each skill in the training path has an Edit button (Cancel while editing) with a menu for share and delete, and its steps can be tapped to change their method.' },
      { kind: 'improved', text: 'A new plan is a draft until you press Save plan: starting one from the planner no longer saves it for you. The Save plan and Save changes button is larger and stands out, and the not-saved banner is gone.' },
    ],
  },
  {
    date: '2026-11-25',
    items: [
      { kind: 'new', text: 'In a plan you can now set a skill\'s start and goal as a level or as XP: a Level / XP switch sits above them when you edit a skill, and each box shows what it is worth in the other unit.' },
      { kind: 'fixed', text: 'The skill editor in a plan had lost its spacing, so its text ran into the card edge. It is back.' },
      { kind: 'new', text: 'Plans now know when they have really started. A plan for a skill you will train later shows Not started, with no behind-schedule warning, until you gain XP in its skills; then it starts by itself and the schedule counts from that moment. A week without XP shows Paused, and the break no longer counts against you. You can also start a plan yourself, or mark it as not started, from its menu or its page.' },
      { kind: 'new', text: 'Hardcore Worlds tracking. A name that has a Hardcore Worlds character now shows a Main / Hardcore Worlds switch on its profile, with the character\'s own stats, charts, gains and achievements, its rank on the Hardcore Worlds hiscores and which life it is on. When a character starts again after a death the profile keeps a Lives list (what each life reached), and followers are told. The Leaderboard has a Hardcore Worlds board too, including the longest life and most resets. In the Account Planner, Hardcore Worlds is a choice next to Main account and Ironman: it leaves out the methods that can kill you and plans from the Hardcore Worlds character\'s stats. Deaths are worked out from the hiscores (a skill that has less XP than before), so two deaths between checks show as one.' },
      { kind: 'new', text: 'Builds in the Account Planner: say what kind of account the plan is for before you pick one: a level 3 skiller, a 1 Defence pure, a zerker (45 Defence), or a Hardcore, Ultimate or Group ironman. The plan then leaves out the skills the build never trains, holds Defence and Prayer at the build\'s caps, drops methods and quests that would break it, and offers ready-made plans made for that build, such as Max your skiller. The Smart Planner follows it too, and your profile can show it beside your name. Free-to-play does the same: members-only skills and quests are locked, and the ready-made plans only cover free skills.' },
      { kind: 'new', text: 'Agility now counts Marks of Grace. Every course that drops them is priced as if you exchange the marks for amylase crystals (10 a mark, at Grace in the Rogues\' Den) and sell those on the Grand Exchange, at live prices after tax. The marks an hour are the Wiki\'s, and the planner, the Agility calculator and the Smart Planner all use the profit.' },
      { kind: 'new', text: 'Clans: you can now ask to join a clan straight from its page or the Clans page, with the usual name box. No invite link is needed, and the clan\'s owner or a moderator still approves each request.' },
      { kind: 'new', text: 'A weekly race for everyone: TickGains Weekly runs an overall XP race from Monday to Monday (Eastern), open to any player. Join with your RuneScape name from the top of the Clans page, watch the leaders and see last week\'s winner.' },
      { kind: 'new', text: 'The Graveyard, released today, is in the quest tracker and the planners: a Master quest (3 quest points, 35,000 Agility, 35,000 Sailing, 15,000 Runecraft and 10,000 Fletching XP, plus two lamps of 75,000 XP) that needs Sailing 65, Agility 65, Woodcutting 56, Fletching 54 and Olaf\'s Quest, The Fremennik Exiles and Pandemonium. The Smart Planner only suggests it once your combat level is up to it.' },
      { kind: 'new', text: 'The new Prison of R\u00e6un Agility course (level 65, unlocked by The Graveyard) is an Agility method in the planners and calculators, counted at the Wiki\'s 2,960 XP a lap on the slow route. Jagex\'s Marks of Grace rates are in its description.' },
      { kind: 'fixed', text: 'Quest tracker: sorting by type, A to Z now puts every group in alphabetical order.' },
      { kind: 'improved', text: 'The feedback button is now a labelled Feedback button, and a small note asks for a bug or an idea once.' },
    ],
  },
  {
    date: '2026-11-24',
    items: [
      { kind: 'new', text: 'Free-to-play plans now cover Attack, Strength, Defence, Hitpoints and Ranged: cows and giant frogs, moss giants and Brutus for melee, and frogs and Brutus for Ranged. The wiki gives hourly rates only for Ranged on Brutus and moss giants; the melee rates are estimates from each monster\'s stats, and say so.' },
      { kind: 'new', text: 'Ironman accounts: pick Ironman next to Members and Free-to-play (plan settings, the add-goal window, every skill calculator, the quick planner and the Smart Planner) and it is remembered everywhere. An ironman\'s pages leave gp out, start from the cheapest routes, offer no make-money strategy or goal, and show the materials list as Supplies to gather.' },
      { kind: 'new', text: 'Free-to-play or members is a switch everywhere you plan: the plan settings, the add-skill-goal window, every skill calculator, the quick planner on a profile and the Smart Planner. A free-to-play route uses free methods only (from the wiki\'s free-to-play guides), says which skills it has no free route for, and your choice is remembered for every new plan, in your account too.' },
      { kind: 'new', text: 'Share your plan\'s progress: a Share button in the corner of the progress card opens a window with a clean picture of the pace chart (plan name, finish date, how complete it is, your progress and pace) to download, copy or post, plus a link to the plan.' },
      { kind: 'new', text: 'The dashboard now names your next quest: the one that does the most for the plan you are working on (a quest your route leans on, or one whose XP your plan would otherwise train for), or the best thing to do next. Press it and the tracker opens on that quest.' },
      { kind: 'new', text: 'Combat level badge: every profile, dashboard and top-gainer card now shows the player\'s combat level under their picture, in gold at 100 and up.' },
      { kind: 'improved', text: 'Smart Planner: a combat plan no longer opens with a one-level step, and Hitpoints is no longer counted as extra hours when your Attack, Strength, Defence or Ranged training already raises it.' },
      { kind: 'improved', text: 'Smart Planner: when your gp budget cuts a step short, the step now says what it gave up, and a quest is only turned into a level goal when its XP really reaches that level.' },
      { kind: 'new', text: 'Free-to-play plans now reach level 99 in Prayer, Cooking and Smithing (bones and vile ashes, pizzas, iron platebodies), with rates from the wiki.' },
      { kind: 'new', text: 'No account needed for a dashboard: enter your name in the planner or tracker and the home page becomes your dashboard in this browser. Claiming the profile unlocks goals, a customised profile and your name.' },
      { kind: 'new', text: 'Move your data without an account: a save code (or restore link) carries your plans, quests, diaries, followed players and hours to another device.' },
      { kind: 'new', text: 'Following now tells you what changed since you were last here, such as XP gained and new 99s, signed in or not.' },
      { kind: 'improved', text: 'Signed out, the site now says what is saved in this browser, how to keep it (an account, a save code, the browser\'s keep-it switch, the home screen on iPhone) and what would lose it.' },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      { kind: 'improved', text: 'The planner remembers how many hours a day you play. Change it once and every new plan starts with it, and it follows your account to every device.' },
      { kind: 'new', text: 'A quest and Achievement Diary tracker, open to everyone with no account: tick off every quest and all 48 diary tiers, see your quest points, what each one needs and gives, and which training methods it opens up. There is a Quests link in the main menu, and the planner points to it.' },
      { kind: 'new', text: 'The tracker suggests what to do next in the Smart Planner style: the quests and diary tiers that open the most for you, each with a plain reason. Add your name to see only what you can start now.' },
      { kind: 'improved', text: 'Following a player now needs a free account, and says so: pressing Follow signed out explains it and offers to sign up or log in.' },
      { kind: 'improved', text: 'Signed out, the tracker now says plainly that progress is kept in this browser only, and a free account keeps it on every device.' },
      { kind: 'improved', text: 'The planner now counts a method as ready when you have the diary tier or the quests behind an item it needs, and the quest tracker lists the quests worth doing next.' },
      { kind: 'fixed', text: 'Gemstone Crab no longer shows one flat 40K xp an hour for every level. It now rises with your level and gear, from about 40K to 100K an hour for a strong account.' },
      { kind: 'new', text: 'The planner now shows which quests give an item or unlock a method needs (Goldsmith gauntlets come from Family Crest, Ancient Magicks from Desert Treasure I). Tick the quest off there and it counts everywhere.' },
      { kind: 'new', text: 'Smart Planner quest advice now comes from the OSRS Wiki: 174 quests with their real rewards, requirements, lengths and the combat level each one needs.' },
      { kind: 'new', text: 'Smart Planner plans stay inside the gp you said you can spend, and say so when a plan had to be trimmed to fit.' },
      { kind: 'new', text: 'A "This plan looks wrong" button in the Smart Planner, and a list of what the plan assumed and which quests it left out and why.' },
      { kind: 'new', text: 'Hover a block in the planner\'s finish line to see what is trained there, with the levels, time, XP and profit or cost. Click it to jump to that skill.' },
      { kind: 'new', text: 'Click a recommended plan to open it without saving it. A clear notice and a Save plan button tell you it is not kept until you save.' },
      { kind: 'improved', text: 'The dashboard\'s What\'s next uses your average over the last 7 full days and counts game days (6 AM to 6 AM Eastern), so a level-up no longer shows a day late.' },
      { kind: 'improved', text: 'This week and 30 days now mean the same thing everywhere: the last 7 and the last 30 game days. Discover, leaderboards, clans, share cards and profiles all agree.' },
      { kind: 'improved', text: 'Share cards write numbers the way the site does (for example +2.0M gp), and their date range starts at the edge of the window.' },
      { kind: 'fixed', text: 'Monkey Madness I had the wrong XP in the planner, and Mage Arena I was listed as giving XP when it gives none.' },
      { kind: 'fixed', text: 'Clan weekly XP counts only the history tracked since a player was added, so it can no longer be inflated by an old import.' },
      { kind: 'fixed', text: 'A value such as 999,999 XP now shows as 1M, not 1000K. The Discover XP tile and its popup agree, and the Hitpoints calculator starts at level 10.' },
    ],
  },
  {
    date: '2026-11-22',
    items: [
      { kind: 'new', text: 'The Smart Planner (Beta): answer a few questions and get a step-by-step plan from your real levels, with the reason for every step. Goals include making money, quests, combat, AFK training and hardcore skilling.' },
      { kind: 'new', text: 'The planner start page offers three ways in: a recommended plan, building your own from a skill, or the Smart Planner. The plans page has a New plan card.' },
      { kind: 'improved', text: 'In the Smart Planner, the gp you can spend is shown as piles of gold coins that grow with the amount, and each goal has pictures.' },
      { kind: 'improved', text: 'Smart plans are named after their goal, for example Make money (Smart Planner).' },
      { kind: 'improved', text: 'On Discover, the top gainer and the site XP figure cover the last 24 hours, so they no longer start over at 6 AM.' },
      { kind: 'fixed', text: 'The Training path cards looked broken after a clash of styles. They are back to normal.' },
    ],
  },
  {
    date: '2026-11-21',
    items: [
      { kind: 'new', text: 'An animated level 99 celebration on profiles, and a congratulations card you can share for any 99.' },
      { kind: 'new', text: 'The History tab lists every level 99 with a Share button, and has a highlights chart of 99s and 200M XP that you can show or hide.' },
      { kind: 'new', text: 'A suggested training order in the planner, with the reason for each skill. New and recommended plans start in that order.' },
      { kind: 'new', text: 'Grand Exchange watchlist cards show a small 30-day price line.' },
      { kind: 'improved', text: 'The planner start page leads with the outcome, shows a live Grand Exchange badge and gives each recommended plan a gp figure.' },
      { kind: 'fixed', text: 'Fixed the site restarting when it ran out of memory while drawing level 99 cards.' },
    ],
  },
  {
    date: '2026-11-20',
    items: [
      { kind: 'new', text: 'Grand Exchange: live prices, a GE Prices page, item pages with price charts, and live gp in the planner and calculators.' },
      { kind: 'new', text: 'Watch Grand Exchange items from their page. Your watchlist shows on the GE Prices page and the dashboard.' },
      { kind: 'new', text: 'Tick quests right inside a plan\'s route details, see what each one needs first, and mark quests as already done.' },
      { kind: 'improved', text: 'Everyone can open the site-wide XP graph on Discover.' },
      { kind: 'improved', text: 'Plan cards show the time left, and the welcome page has a Grand Exchange band with live prices.' },
      { kind: 'improved', text: 'Deleting a skill in the planner asks in the site\'s own window.' },
      { kind: 'fixed', text: 'Grand Exchange prices now refresh reliably every five minutes.' },
    ],
  },
  {
    date: '2026-11-19',
    items: [
      { kind: 'new', text: 'Quest shortcuts in the planner, starting with the Runecraft opening.' },
      { kind: 'improved', text: 'Plan cards skip training methods you cannot use, so their time and profit match the plan page.' },
      { kind: 'improved', text: 'Profile claims send a reminder email, then a closing notice, so a claim is not left hanging.' },
    ],
  },
  {
    date: '2026-11-18',
    items: [
      { kind: 'new', text: 'A What\'s next timeline on plan pages, dating each level and goal.' },
      { kind: 'new', text: 'A plan can be the goal on your profile, and goals can be created from the planner.' },
      { kind: 'new', text: 'Profile owners are told who congratulated them. A new Daeyalt essence Runecraft method is in the planner.' },
      { kind: 'improved', text: 'A redesigned notification menu with settings first, and a profile claim badge that clears once seen.' },
      { kind: 'improved', text: 'In the skill editor, Cancel discards your changes and Done became Save. A tidier Clans page, and the homepage highlights clans, compare and accounts.' },
      { kind: 'fixed', text: 'Sharing a plan no longer saves it.' },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      { kind: 'new', text: 'A redesigned planner: a plans overview, a page and link for every plan, per-skill editing, route sharing and Runecraft fixes.' },
      { kind: 'new', text: 'A welcome page for accounts with no claimed profile, where you can claim one in place.' },
      { kind: 'improved', text: 'The week chart has a dashed "usual by now" line on today\'s bar, and the day recap compares today with your usual pace.' },
      { kind: 'improved', text: 'Pace is measured over real elapsed time, not whole game days.' },
      { kind: 'improved', text: 'Clans pages look like the planner, Start a clan opens in a window, and modal close buttons are larger, especially on phones.' },
    ],
  },
  {
    date: '2026-11-16',
    items: [
      { kind: 'new', text: 'A new planner start screen with tabbed results and a method picker with icons.' },
      { kind: 'new', text: 'A feedback form in the corner of the site, a refresh button on the dashboard, and top gainer days on profiles and Discover.' },
      { kind: 'improved', text: 'The top gainer shows hours while the lead is under a day, then days. Pages show loading placeholders instead of blank space.' },
      { kind: 'improved', text: 'The Discover tile for level-ups is now labelled Levels gained.' },
    ],
  },
  {
    date: '2026-11-15',
    items: [
      { kind: 'new', text: 'Clan owners and moderators can add members by name, and the players added are notified.' },
      { kind: 'new', text: 'A dashboard card for your active clan competitions, with your rank in each.' },
      { kind: 'improved', text: 'In the planner, hovering a requirement icon explains why it is a requirement.' },
    ],
  },
  {
    date: '2026-11-14',
    items: [
      { kind: 'new', text: 'Clans: invite links, clan cards, XP competitions, a Clans hub and My clans, Skill of the Week, and join requests.' },
      { kind: 'new', text: 'A dashboard as the home page when you are signed in: your week, plans, what\'s next, milestones, inbox, following and goals.' },
      { kind: 'new', text: 'Profiles show followers and following, streaks and badges. New plan guides and an OSRS XP table page.' },
      { kind: 'improved', text: 'Claiming a profile has an online window and an in-game ping button. A verified profile counts as you on Compare.' },
      { kind: 'fixed', text: 'Clan and competition XP is now counted from the right moment.' },
    ],
  },
  {
    date: '2026-11-13',
    items: [
      { kind: 'improved', text: 'The planner got a pace chart, a mode with no plan yet, methods chosen per level, and sharing without an account.' },
      { kind: 'fixed', text: 'Compare checks the names you type before leaving the form.' },
    ],
  },
  {
    date: '2026-11-11',
    items: [
      { kind: 'new', text: 'Planner overhaul: a timeline for your goals, live progress, requirements and a quest tracker.' },
      { kind: 'new', text: 'Public shareable plans with their own page, a link preview card and a Use this plan button.' },
      { kind: 'new', text: 'Saved plans with a plan switcher, unsaved-change tracking and Save as new. Recommended plans: all skills to 70, 80, 90 or 99, combat 99 and total level.' },
      { kind: 'new', text: 'A My account hub with Overview, Plans, Goals, Quests, Records, Notifications and Settings, and notification preferences.' },
      { kind: 'new', text: 'The planner projects your finish date from your real daily pace and says how early or late you are.' },
      { kind: 'improved', text: 'The progress bar is a timeline spaced by training time, personal record notices come once per game day, and checkboxes match the site\'s theme.' },
      { kind: 'improved', text: 'Plans are saved for your own claimed profile; plans for other players can still be shared.' },
    ],
  },
  {
    date: '2026-11-10',
    items: [
      { kind: 'new', text: 'Accounts: sign up with email, log in, reset your password, and claim a tracked player with an in-game code to get a verified tick.' },
      { kind: 'new', text: 'Follow players with a strip on your homepage, a notification bell and inbox, and profile customization with a picture upload. Public goals come with a share card.' },
      { kind: 'new', text: 'Challenge a friend with a shareable link and preview card, and an email list you can join or leave.' },
      { kind: 'new', text: 'The profile Overview was rebuilt: a week strip, records to beat, a skill board and a road to max. Plus a day recap, a nav search box, and link previews with the player\'s picture, level, XP, rank and weekly gain.' },
      { kind: 'fixed', text: 'iPhones no longer zoom when you tap a field, and browsers stop offering saved logins in player name boxes.' },
      { kind: 'fixed', text: 'A stale tab after an update now reloads itself instead of breaking.' },
    ],
  },
  {
    date: '2026-11-09',
    items: [
      { kind: 'new', text: 'Skill calculators, a page for every skill goal, a method picker and a Profitable strategy.' },
      { kind: 'new', text: 'Compare two players side by side, with rivals. A Records tab with shareable personal records, and a quick planner from any skill row.' },
      { kind: 'new', text: 'Congratulations for new 99s: a strip on the profile, a badge, and pills in the activity feed.' },
      { kind: 'improved', text: 'A game day now runs from 6 AM to 6 AM Eastern, so XP gained overnight counts for the day you played.' },
      { kind: 'improved', text: 'Recent players in search, generated avatars, richer suggestions, and a Discord link in the footer.' },
      { kind: 'fixed', text: 'The 7-day table gain and several mobile layouts were corrected.' },
    ],
  },
  {
    date: '2026-11-08',
    items: [
      { kind: 'new', text: 'A leaderboard page, and a planner overhaul with audited methods, goal cards, global strategies, a budget, a timeline, saved plans and a materials list.' },
      { kind: 'improved', text: 'Share cards show progress to the next level and compare fairly with the previous period.' },
      { kind: 'fixed', text: 'Gains over a period now start from the right snapshot, and imported history from before tracking no longer skews them. Mahogany Homes data was corrected, and numbers have commas.' },
    ],
  },
  {
    date: '2026-11-07',
    items: [
      { kind: 'new', text: 'Player profiles with tabs for achievements, milestones, goals and history, and a Discover page with a live activity feed, leaderboard, spotlight, trending and most improved.' },
      { kind: 'new', text: 'Share cards for a day, a week or a month, a redesigned homepage, and a 7-day XP sparkline on profiles.' },
      { kind: 'improved', text: 'Hiscores are checked every hour for active players and every day for players who have gone quiet.' },
      { kind: 'fixed', text: 'Profile header buttons that could not be clicked now work.' },
    ],
  },
  {
    date: '2026-11-06',
    items: [
      { kind: 'new', text: 'The Account Planner: set skill goals and get a training route, hours and GP estimates.' },
      { kind: 'new', text: 'Shareable weekly progress cards, a period selector for gains, profile badges, and older history imported from Wise Old Man.' },
      { kind: 'improved', text: 'A sticky navigation bar, a new logo and branded link previews.' },
      { kind: 'fixed', text: 'Today\'s gains reset correctly, and training guide XP rates were corrected.' },
    ],
  },
  {
    date: '2026-11-05',
    items: [
      { kind: 'new', text: 'TickGains launched: enter an OSRS name to see XP, level and rank gains, with real skill icons, Sailing, a level progress bar and training recommendations with time to the next level.' },
      { kind: 'new', text: 'Snapshots are grouped by day and expand to the hour, and every player has a page of their own.' },
    ],
  },
]
