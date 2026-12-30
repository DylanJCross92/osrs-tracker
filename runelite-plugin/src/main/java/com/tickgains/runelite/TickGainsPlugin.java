package com.tickgains.runelite;

import com.google.gson.Gson;
import com.google.inject.Provides;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.inject.Inject;
import net.runelite.api.ChatMessageType;
import net.runelite.api.Client;
import net.runelite.api.GameState;
import net.runelite.api.Player;
import net.runelite.api.Skill;
import net.runelite.api.WorldType;
import net.runelite.api.coords.WorldPoint;
import net.runelite.api.events.CommandExecuted;
import net.runelite.api.events.GameStateChanged;
import net.runelite.api.events.GameTick;
import net.runelite.api.events.MenuOptionClicked;
import net.runelite.client.util.Text;
import net.runelite.client.chat.ChatMessageManager;
import net.runelite.client.chat.QueuedMessage;
import net.runelite.client.callback.ClientThread;
import net.runelite.client.config.ConfigManager;
import net.runelite.client.eventbus.Subscribe;
import net.runelite.client.events.ConfigChanged;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import okhttp3.OkHttpClient;

@PluginDescriptor(
	name = "TickGains",
	enabledByDefault = true,
	description = "Syncs your quests, diaries, farm timers and stats to tickgains.com",
	tags = {"quests", "diaries", "tracker", "sync", "planner", "farming", "birdhouse", "timers"}
)
public class TickGainsPlugin extends Plugin
{
	// The game fills in quest and diary state a few ticks after logging in; reading sooner would report everything as not done.
	private static final int TICKS_AFTER_LOGIN = 10;
	// After that, look for changes about every 30 seconds. Nothing is sent unless something changed.
	private static final int TICKS_BETWEEN_CHECKS = 50;
	private static final long RETRY_UNREACHABLE_MS = 5 * 60_000L;
	private static final long RETRY_REFUSED_MS = 15 * 60_000L;

	// How long after using a seed on a patch we will still believe the Farming XP that follows came from planting it (they may have to walk over).
	private static final int TICKS_TO_PLANT = 25;
	// How long a claim waits before asking the site to check that the hiscores have not changed. A little over the site's own two minutes.
	private static final int TICKS_BEFORE_CLAIM_CONFIRM = 210;

	// Bird houses: one varp per house, the same ones RuneLite's Time Tracking reads. A house with seed in it has a value that is a multiple of 3.
	private static final int[] BIRD_HOUSE_VARPS = {1626, 1627, 1628, 1629};

	// Worlds where progress belongs to a temporary character, and must not overwrite the real one's.
	private static final EnumSet<WorldType> SKIPPED_WORLDS = EnumSet.of(
		WorldType.SEASONAL, WorldType.DEADMAN, WorldType.TOURNAMENT_WORLD, WorldType.FRESH_START_WORLD,
		WorldType.BETA_WORLD, WorldType.NOSAVE_MODE, WorldType.QUEST_SPEEDRUNNING, WorldType.PVP_ARENA);

	@Inject
	private Client client;

	@Inject
	private ClientThread clientThread;

	@Inject
	private TickGainsConfig config;

	@Inject
	private ChatMessageManager chat;

	@Inject
	private OkHttpClient http;

	@Inject
	private Gson gson;

	private TickGainsApi api;
	private int ticksUntilCheck;
	private boolean newLogin = true;

	// Who is logged in, noted while they play: by the time they are back at the login screen the game no longer says.
	private String playing;
	private int ticksPlayed;

	// A seed that was just used on a patch, waiting for the Farming XP that says it went in.
	private String planting;
	private int plantingFarmingXp;
	private int plantingTicksLeft;

	private final boolean[] birdHouseSeeded = new boolean[BIRD_HOUSE_VARPS.length];
	private boolean birdHousesKnown;

	// A claim started with ::tickgains claim.
	private volatile int claimId;
	private int claimTicksLeft;
	private Map<String, Integer> claimXp;

	// Also touched from OkHttp's thread when a sync answers.
	private final Map<String, String> lastSent = new ConcurrentHashMap<>();
	private volatile boolean sending;
	private volatile long retryAt;
	private volatile String refusedKey;

	@Provides
	TickGainsConfig provideConfig(ConfigManager configManager)
	{
		return configManager.getConfig(TickGainsConfig.class);
	}

	@Override
	protected void startUp()
	{
		api = new TickGainsApi(http, gson);
		reset();
	}

	@Override
	protected void shutDown()
	{
		reset();
	}

	private void reset()
	{
		lastSent.clear();
		retryAt = 0;
		refusedKey = null;
		ticksUntilCheck = TICKS_AFTER_LOGIN;
		forgetSession();
	}

	private void forgetSession()
	{
		playing = null;
		ticksPlayed = 0;
		planting = null;
		birdHousesKnown = false;
		claimId = 0;
	}

	@Subscribe
	public void onConfigChanged(ConfigChanged event)
	{
		if (TickGainsConfig.GROUP.equals(event.getGroup()))
		{
			// Settings change on the UI thread; everything reset here belongs to the client thread.
			clientThread.invokeLater(() ->
			{
				reset();
				ticksUntilCheck = 2;
			});
		}
	}

	@Subscribe
	public void onGameStateChanged(GameStateChanged event)
	{
		GameState state = event.getGameState();
		if (state == GameState.LOGIN_SCREEN || state == GameState.HOPPING || state == GameState.LOGGING_IN)
		{
			if (playing != null && config.statsOnLogout())
			{
				sendEvent(playing, "logout", null);
			}
			forgetSession();
			newLogin = true;
		}
		else if (state == GameState.LOGGED_IN && newLogin)
		{
			// LOGGED_IN also follows every loading screen, so only the first one after a login or hop restarts the wait.
			newLogin = false;
			ticksUntilCheck = TICKS_AFTER_LOGIN;
		}
	}

	@Subscribe
	public void onGameTick(GameTick event)
	{
		watchGame();

		if (--ticksUntilCheck > 0)
		{
			return;
		}
		ticksUntilCheck = TICKS_BETWEEN_CHECKS;

		if (sending || System.currentTimeMillis() < retryAt)
		{
			return;
		}
		String key = usableKey();
		if (key == null)
		{
			return;
		}

		SyncPayload payload = SyncPayload.read(client);
		if (payload == null)
		{
			return;
		}
		String json = gson.toJson(payload);
		String character = payload.accountHash;
		if (json.equals(lastSent.get(character)))
		{
			return;
		}

		sending = true;
		api.sync(key, json, (status, error) ->
		{
			sending = false;
			if (status == 200)
			{
				lastSent.put(character, json);
				if (config.chatMessages())
				{
					say("TickGains: quests and diaries synced.");
				}
			}
			else if (status == 401)
			{
				refusedKey = key;
				say("TickGains: " + (error != null ? error : "your sync key was not accepted."));
			}
			else if (status >= 400 && status < 500 && status != 429)
			{
				retryAt = System.currentTimeMillis() + RETRY_REFUSED_MS;
				say("TickGains: " + (error != null ? error : "the sync was not accepted."));
			}
			else
			{
				// Offline, rate limited or the site is restarting: try again later without bothering the player.
				retryAt = System.currentTimeMillis() + RETRY_UNREACHABLE_MS;
			}
		});
	}

	/** The sync key, or null when syncing is off, has no key, or this is a world whose progress is not the character's own. Client thread only. */
	private String usableKey()
	{
		for (WorldType type : client.getWorldType())
		{
			if (SKIPPED_WORLDS.contains(type))
			{
				return null;
			}
		}
		return configuredKey();
	}

	private String configuredKey()
	{
		if (!config.sync())
		{
			return null;
		}
		String key = config.syncKey() == null ? "" : config.syncKey().trim();
		return key.isEmpty() || key.equals(refusedKey) ? null : key;
	}

	private void sendEvent(String accountHash, String type, String item)
	{
		String key = configuredKey();
		if (key == null)
		{
			return;
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("v", 1);
		body.put("accountHash", accountHash);
		body.put("type", type);
		if (item != null)
		{
			body.put("item", item);
		}
		// Nothing to say in chat either way: a missed event costs a timer or an early stats refresh, no more.
		api.event(key, gson.toJson(body), (status, error) ->
		{
		});
	}

	private void watchGame()
	{
		if (client.getGameState() != GameState.LOGGED_IN)
		{
			return;
		}
		if (playing == null)
		{
			if (client.getAccountHash() == -1 || usableKey() == null)
			{
				return;
			}
			playing = Long.toString(client.getAccountHash());
		}
		ticksPlayed++;

		if (planting != null)
		{
			if (client.getSkillExperience(Skill.FARMING) > plantingFarmingXp)
			{
				if (config.timers())
				{
					sendEvent(playing, "plant", planting);
				}
				planting = null;
			}
			else if (--plantingTicksLeft <= 0)
			{
				planting = null;
			}
		}

		// The first look after logging in is only remembered: houses filled earlier are not news.
		if (ticksPlayed >= TICKS_AFTER_LOGIN)
		{
			boolean filled = false;
			for (int i = 0; i < BIRD_HOUSE_VARPS.length; i++)
			{
				int value = client.getVarpValue(BIRD_HOUSE_VARPS[i]);
				boolean seeded = value > 0 && value % 3 == 0;
				filled |= birdHousesKnown && seeded && !birdHouseSeeded[i];
				birdHouseSeeded[i] = seeded;
			}
			birdHousesKnown = true;
			if (filled && config.timers() && onFossilIsland())
			{
				sendEvent(playing, "birdhouse", null);
			}
		}

		if (claimId != 0)
		{
			watchClaim();
		}
	}

	private boolean onFossilIsland()
	{
		Player player = client.getLocalPlayer();
		if (player == null)
		{
			return false;
		}
		WorldPoint at = player.getWorldLocation();
		switch (at.getRegionID())
		{
			case 14650:
			case 14651:
			case 14652:
			case 14906:
			case 14907:
			case 15162:
			case 15163:
				return true;
			default:
				return false;
		}
	}

	@Subscribe
	public void onMenuOptionClicked(MenuOptionClicked event)
	{
		if (playing == null || !config.timers())
		{
			return;
		}
		String target = Text.removeTags(event.getMenuTarget());
		int arrow = target.indexOf(" -> ");
		if (arrow < 0)
		{
			return;
		}
		String item = target.substring(0, arrow).trim();
		String on = target.substring(arrow + 4).toLowerCase();
		String lower = item.toLowerCase();
		boolean seed = lower.endsWith(" seed") || lower.endsWith(" sapling") || lower.endsWith(" spore");
		if (seed && (on.contains("patch") || on.contains("allotment")))
		{
			planting = item;
			plantingFarmingXp = client.getSkillExperience(Skill.FARMING);
			plantingTicksLeft = TICKS_TO_PLANT;
		}
	}

	private Map<String, Integer> readXp()
	{
		Map<String, Integer> xp = new LinkedHashMap<>();
		for (Skill skill : Skill.values())
		{
			if (!"Overall".equalsIgnoreCase(skill.getName()))
			{
				xp.put(skill.getName(), client.getSkillExperience(skill));
			}
		}
		return xp;
	}

	@Subscribe
	public void onCommandExecuted(CommandExecuted event)
	{
		String[] args = event.getArguments();
		if (!"tickgains".equalsIgnoreCase(event.getCommand()))
		{
			return;
		}
		if (args.length == 0 || !"claim".equalsIgnoreCase(args[0]))
		{
			say("TickGains: type ::tickgains claim to claim this character's profile.");
			return;
		}
		if (client.getGameState() != GameState.LOGGED_IN)
		{
			return;
		}
		String key = usableKey();
		Player player = client.getLocalPlayer();
		if (key == null || player == null || player.getName() == null || client.getAccountHash() == -1)
		{
			say("TickGains: turn on Sync to TickGains and paste in your sync key first. This does not work on temporary worlds.");
			return;
		}

		Map<String, Integer> xp = readXp();
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("v", 1);
		body.put("accountHash", Long.toString(client.getAccountHash()));
		body.put("name", player.getName().replace('\u00a0', ' '));
		body.put("xp", xp);
		claimId = 0;
		claimXp = xp;
		claimTicksLeft = TICKS_BEFORE_CLAIM_CONFIRM;
		say("TickGains: checking with the hiscores...");
		api.claim(key, gson.toJson(body), (status, error, id) ->
		{
			if (status == 200 && id != 0)
			{
				claimId = id;
				say("TickGains: claim started. Stay logged in for 2 minutes without gaining any XP. I'll tell you when to log out.");
			}
			else
			{
				say("TickGains: " + (error != null ? error : "could not reach tickgains.com. Try again in a minute."));
			}
		});
	}

	private void watchClaim()
	{
		if (!readXp().equals(claimXp))
		{
			claimId = 0;
			say("TickGains: you gained XP, so this claim can't finish. Type ::tickgains claim to start again, then stand still.");
			return;
		}
		if (--claimTicksLeft > 0)
		{
			return;
		}
		String key = configuredKey();
		int id = claimId;
		claimId = 0;
		if (key == null)
		{
			return;
		}
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("v", 1);
		body.put("id", id);
		api.confirmClaim(key, gson.toJson(body), (status, error) ->
		{
			if (status == 200)
			{
				say("TickGains: now log out. Your profile will be yours on tickgains.com within a few minutes.");
			}
			else
			{
				say("TickGains: " + (error != null ? error : "could not reach tickgains.com. Type ::tickgains claim to try again."));
			}
		});
	}

	private void say(String message)
	{
		chat.queue(QueuedMessage.builder()
			.type(ChatMessageType.CONSOLE)
			// Escaped, because some messages come from the site and should only ever show as plain text.
			.runeLiteFormattedMessage(Text.escapeJagex(message.length() > 300 ? message.substring(0, 300) : message))
			.build());
	}
}
