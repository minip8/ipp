This is an **as-of join**: each row on the left gets the newest row on the right that was known at that moment. Trading data needs it all the time, for example to join each trade to the last quote before it.

**Approaches**
- For each wave, look through all wind reports: O(waves * winds).
- Group the wind reports by beach, then binary search the group of each wave's beach: O((waves + winds) log winds). It works for waves in any order, but does not use that they are sorted.
- Expected: one pass through both logs. Keep the last speed per beach in a hash map. Before answering a wave, read all wind reports with `time <= wave time` into the map. O(waves + winds), and the only thing kept is one speed per beach, so it also works on streams.

**Common wrong turns**
- `<` instead of `<=`, which loses a report at the time of the wave.
- Moving a pointer only until the first report of the right beach: the reports of other beaches on the way must go into the map, and a newer one of this beach may still follow.
- Searching the wind log from the front again for every wave: quadratic, even if the search stops at the time of the wave.
- Treating speed `0` as "no report" (`if speed:` or `speeds.get(beach) or -1`).
- In C++, `speeds[beach]` creates a 0 for a beach without reports.
- Taking the report **closest** in time. That uses data from the future, which makes a backtest look better than it is.

**Hint ladder**
1. At the moment of a wave, which facts about each beach matter?
2. When does such a fact change?
3. Both logs are sorted. In which order would you read them if they were one log?

**Follow-ups**
- In pandas? (`merge_asof(waves, winds, on="time", by="beach")`. Both frames must be sorted by `time` as a whole, not within each beach. The default direction is backward and equal times match. Waves without a report get `NaN`, which turns whole-number speeds into floats.)
- A wind report older than `maxAge` no longer counts. (Keep the time next to the speed. In pandas, `tolerance`.)
- For trades and quotes: how far from the mid did each trade happen? (Join first, then take `price - (bid + ask) / 2`. Trades without a quote get no value, not 0. To avoid fractions, keep `2 * price - bid - ask`.)
- What should equal times mean for trades and quotes? (With coarse clocks the quote may have come **after** the trade, or because of it. The careful choice is strictly earlier, or a sequence number if the data has one.)
- Reports arrive up to `d` seconds late. (Answer a wave only once `d` seconds have passed since its time, and hold the reports in a heap by time until then.)
- The logs are too big for one machine. (Split both by beach: no beach needs data from another.)
