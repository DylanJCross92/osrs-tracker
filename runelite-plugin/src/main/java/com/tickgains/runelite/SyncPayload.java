package com.tickgains.runelite;

import java.util.Map;
import java.util.TreeMap;
import net.runelite.api.Client;
import net.runelite.api.Player;
import net.runelite.api.Quest;

/**
 * What is sent to TickGains for one character. The field names are the JSON the server reads.
 */
class SyncPayload
{
	private static final int ACCOUNT_TYPE_VARBIT = 1777;
	private static final int QUEST_POINTS_VARP = 101;

	// Varbits for each region's Easy, Medium, Hard and Elite reward tier, keyed by the region's id on TickGains.
	private static final Map<String, int[]> DIARIES = new TreeMap<>();

	static
	{
		DIARIES.put("ardougne", new int[]{4458, 4459, 4460, 4461});
		DIARIES.put("desert", new int[]{4483, 4484, 4485, 4486});
		DIARIES.put("falador", new int[]{4462, 4463, 4464, 4465});
		DIARIES.put("fremennik", new int[]{4491, 4492, 4493, 4494});
		DIARIES.put("kandarin", new int[]{4475, 4476, 4477, 4478});
		DIARIES.put("karamja", new int[]{3578, 3599, 3611, 4566});
		DIARIES.put("kourend-kebos", new int[]{7925, 7926, 7927, 7928});
		DIARIES.put("lumbridge-draynor", new int[]{4495, 4496, 4497, 4498});
		DIARIES.put("morytania", new int[]{4487, 4488, 4489, 4490});
		DIARIES.put("varrock", new int[]{4479, 4480, 4481, 4482});
		DIARIES.put("western-provinces", new int[]{4471, 4472, 4473, 4474});
		DIARIES.put("wilderness", new int[]{4466, 4467, 4468, 4469});
	}

	final int v = 1;
	final String accountHash;
	final String name;
	final int accountType;
	final int questPoints;
	final Map<String, String> quests;
	final Map<String, boolean[]> diaries;

	private SyncPayload(String accountHash, String name, int accountType, int questPoints,
		Map<String, String> quests, Map<String, boolean[]> diaries)
	{
		this.accountHash = accountHash;
		this.name = name;
		this.accountType = accountType;
		this.questPoints = questPoints;
		this.quests = quests;
		this.diaries = diaries;
	}

	/**
	 * Reads the logged-in character. Client thread only. Null until the game knows who is playing.
	 */
	static SyncPayload read(Client client)
	{
		Player player = client.getLocalPlayer();
		long hash = client.getAccountHash();
		if (player == null || player.getName() == null || hash == -1)
		{
			return null;
		}

		Map<String, String> quests = new TreeMap<>();
		for (Quest quest : Quest.values())
		{
			switch (quest.getState(client))
			{
				case FINISHED:
					quests.put(quest.getName(), "finished");
					break;
				case IN_PROGRESS:
					quests.put(quest.getName(), "in_progress");
					break;
				default:
					quests.put(quest.getName(), "not_started");
			}
		}

		Map<String, boolean[]> diaries = new TreeMap<>();
		for (Map.Entry<String, int[]> region : DIARIES.entrySet())
		{
			int[] varbits = region.getValue();
			boolean[] done = new boolean[varbits.length];
			for (int i = 0; i < varbits.length; i++)
			{
				done[i] = client.getVarbitValue(varbits[i]) > 0;
			}
			diaries.put(region.getKey(), done);
		}

		return new SyncPayload(Long.toString(hash), player.getName().replace('\u00a0', ' '),
			client.getVarbitValue(ACCOUNT_TYPE_VARBIT), client.getVarpValue(QUEST_POINTS_VARP), quests, diaries);
	}
}
