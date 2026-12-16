package com.tickgains.runelite;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;

@ConfigGroup(TickGainsConfig.GROUP)
public interface TickGainsConfig extends Config
{
	String GROUP = "tickgains";

	@ConfigItem(
		position = 0,
		keyName = "sync",
		name = "Sync to TickGains",
		description = "Send your completed quests and achievement diaries to your TickGains account",
		warning = "This plugin sends your IP address, character name, account type, an ID for your character, your quests, "
			+ "quest points and achievement diaries, when you log out or hop worlds, and when you plant a crop or fill a bird house "
			+ "to tickgains.com, a 3rd party website not controlled or verified by the RuneLite developers. "
			+ "Your XP is only sent if you type ::tickgains claim."
	)
	default boolean sync()
	{
		return false;
	}

	@ConfigItem(
		position = 1,
		keyName = "syncKey",
		name = "Sync key",
		description = "Get this from tickgains.com, under My account, RuneLite",
		secret = true
	)
	default String syncKey()
	{
		return "";
	}

	@ConfigItem(
		position = 2,
		keyName = "statsOnLogout",
		name = "Update stats when I log out",
		description = "Tell TickGains when you log out or hop, so it fetches your new stats straight away"
	)
	default boolean statsOnLogout()
	{
		return true;
	}

	@ConfigItem(
		position = 3,
		keyName = "timers",
		name = "Farm and bird house timers",
		description = "Start a timer on TickGains when you plant a crop or fill a bird house"
	)
	default boolean timers()
	{
		return true;
	}

	@ConfigItem(
		position = 4,
		keyName = "chatMessages",
		name = "Chat messages",
		description = "Say in the chatbox when something is synced. Problems with your sync key are always shown."
	)
	default boolean chatMessages()
	{
		return true;
	}
}
