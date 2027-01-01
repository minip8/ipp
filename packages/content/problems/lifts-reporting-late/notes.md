**Approaches**
- Keep every report and search all of them for finished minutes on each call: O(reports) per call, too slow for many small bundles.
- Expected: a map from lift name to column, a map from minute to open row (filled with -1), and a min-heap of the open minutes. Each report writes one cell. After the bundle, take minutes off the heap while the smallest is below `newest - delay`. With M lifts, R reports and T rows: O(R + T (log T + M)).
- An ordered map from minute to row does the work of both the hash map and the heap.

**How it is built up in an interview**
1. Minutes never decrease (`delay = 0`): one open row is enough. Emit it when the minute changes. The same minute may go on in the next bundle, so the end of a bundle finishes nothing.
2. The lifts of one minute come in any order and may repeat: the column map and "last one wins" take care of it.
3. Late reports: several open rows, and a rule for when a row is safe.

Starting with part 1 is fine. What counts is how little has to change for part 3.

**Why finishing at the end of the bundle is enough**
`newest` only grows, and a report for a minute below `newest - delay` never comes. So no report in the bundle can touch a row that became finished earlier in the same bundle, and later rows always have larger minutes than the ones returned.

**Common wrong turns**
- Finishing row `newest - delay` itself: a report exactly `delay` late is allowed.
- Treating the end of a bundle as the end of a minute.
- Using 0 for a missing lift: 0 riders is a real report.
- Pushing a minute on the heap for every report instead of once per new row, which then returns rows twice.
- Comparing with the last report's minute instead of the largest so far.
- Columns in the order given instead of alphabetical.
- Producing rows for minutes nobody reported: with minutes up to 10^9 that never ends.

**Hint ladder**
1. Suppose nothing is ever late. When do you know that a row is complete?
2. With a delay of 2 and a newest minute of 12, which minutes can still get a report?
3. Several rows are open at once. What do you need to find among them, again and again?

**Follow-ups**
- A report later than allowed arrives after all. Drop and count it, raise an error, or send a corrected row? Each needs to know which rows are already out.
- One lift's clock runs far ahead and a single report finishes everything. How would you protect the table? For example, hold back jumps until a second lift confirms them.
- No limit on lateness, but each lift reports in order: a row is finished when every lift has passed its minute, so keep the newest minute per lift and use the smallest of them.
- New lifts may appear during the day: what happens to rows that are already out?
- Memory: how many rows can be open at once? At most `delay + 1`, one per minute from `newest - delay` to `newest`.
