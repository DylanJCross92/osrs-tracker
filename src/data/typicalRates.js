// How far below its best case a method's xp an hour usually is for a regular player.
//
// The rates in data/trainingMethods.js are the best the wiki says a method can do: perfect clicks, the right setup, no mistakes (the wiki calls
// gnome benches "the best possible experience rate", just over 1.1M an hour). A player who is not clicking perfectly gets less, and the more a method
// depends on clicking the more it differs. A method carries a `typicalFactor`: what a typical player's rate is as a share of the best case.
// 1 means it does not vary enough to show a range (AFK and low effort methods run at much the same rate for everyone).
//
// The shares are our estimates, not wiki figures: by effort (the `intensity` on every method), with a few methods set by hand below.

export const TYPICAL_BY_INTENSITY = { AFK: 1, Low: 1, Medium: 0.82, High: 0.72 }

// Set by hand where the method is known to differ from the rest of its effort level. Ids are `<skill>-<method id>`.
export const TYPICAL_OVERRIDES = {
  // 840 XP a bench, six mahogany planks each, fetched by the demon butler: the rate depends on clicking every bench the moment it is ready.
  'construction-gnome-benches': 0.75,
}

/** The share of the best-case rate a typical player gets: 1 when the method does not vary enough to show a range. */
export const typicalFactorFor = (id, intensity) => TYPICAL_OVERRIDES[id] ?? TYPICAL_BY_INTENSITY[intensity] ?? 1

// A range is only shown when the typical rate is at least this far below the best (a 5% gap is not worth a range).
export const RANGE_BELOW = 0.9
