package com.tickgains.runelite;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import java.io.IOException;
import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.HttpUrl;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.ResponseBody;

/**
 * Posts to TickGains. Answers on OkHttp's thread.
 */
class TickGainsApi
{
	// Only the development launcher in src/test ever changes this, to try the plugin against a local server.
	static String baseUrl = "https://tickgains.com";
	private static final MediaType JSON = MediaType.parse("application/json; charset=utf-8");

	interface Listener
	{
		/**
		 * @param status the HTTP status, or 0 when the site could not be reached
		 * @param error  the site's explanation when it refused, otherwise null
		 */
		void done(int status, String error);
	}

	interface ClaimListener
	{
		/**
		 * @param status the HTTP status, or 0 when the site could not be reached
		 * @param error  the site's explanation when it refused, otherwise null
		 * @param id     the claim the site opened, or 0
		 */
		void done(int status, String error, int id);
	}

	private static class ClaimBody
	{
		int id;
	}

	private interface Answer
	{
		void done(int status, String error, String body);
	}

	private static class ErrorBody
	{
		String error;
	}

	private final OkHttpClient http;
	private final Gson gson;

	TickGainsApi(OkHttpClient http, Gson gson)
	{
		this.http = http;
		this.gson = gson;
	}

	void sync(String key, String json, Listener listener)
	{
		post("/api/runelite/sync", key, json, (status, error, body) -> listener.done(status, error));
	}

	void event(String key, String json, Listener listener)
	{
		post("/api/runelite/event", key, json, (status, error, body) -> listener.done(status, error));
	}

	void claim(String key, String json, ClaimListener listener)
	{
		post("/api/runelite/claim", key, json, (status, error, body) ->
		{
			int id = 0;
			if (status == 200)
			{
				try
				{
					ClaimBody parsed = gson.fromJson(body, ClaimBody.class);
					id = parsed == null ? 0 : parsed.id;
				}
				catch (JsonParseException e)
				{
					// Treated as no claim.
				}
			}
			listener.done(status, error, id);
		});
	}

	void confirmClaim(String key, String json, Listener listener)
	{
		post("/api/runelite/claim/confirm", key, json, (status, error, body) -> listener.done(status, error));
	}

	private void post(String path, String key, String json, Answer answer)
	{
		HttpUrl url = HttpUrl.parse(baseUrl + path);
		Request request;
		try
		{
			request = new Request.Builder()
				.url(url)
				.header("Authorization", "Bearer " + key)
				.post(RequestBody.create(JSON, json))
				.build();
		}
		catch (IllegalArgumentException e)
		{
			// A key with characters that cannot go in a header was never one of ours.
			answer.done(401, "That sync key is not valid. Copy it again from tickgains.com.", null);
			return;
		}

		http.newCall(request).enqueue(new Callback()
		{
			@Override
			public void onFailure(Call call, IOException e)
			{
				answer.done(0, null, null);
			}

			@Override
			public void onResponse(Call call, Response response)
			{
				String text = null;
				String error = null;
				try (ResponseBody body = response.body())
				{
					text = body == null ? null : body.string();
					if (!response.isSuccessful() && text != null)
					{
						ErrorBody parsed = gson.fromJson(text, ErrorBody.class);
						error = parsed == null ? null : parsed.error;
					}
				}
				catch (IOException | JsonParseException e)
				{
					// The status says enough.
				}
				answer.done(response.code(), error, text);
			}
		});
	}
}
