package com.tickgains.runelite;

import net.runelite.client.RuneLite;
import net.runelite.client.externalplugins.ExternalPluginManager;

/** Starts RuneLite with the TickGains plugin loaded, for trying it in the game. */
public class TickGainsPluginTest
{
	@SuppressWarnings("unchecked")
	public static void main(String[] args) throws Exception
	{
		TickGainsApi.baseUrl = System.getProperty("tickgains.url", TickGainsApi.baseUrl);
		ExternalPluginManager.loadBuiltin(TickGainsPlugin.class);
		RuneLite.main(args);
	}
}
