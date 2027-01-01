**Approaches**
- Check every pass for every day asked about: O(passes * days), too slow. An array with one counter per day fails because days go up to 10^9.
- `most`, expected: a sweep over the sorted first and last days. On equal days, count the passes that start before removing those that end, because a pass is still valid on its last day. O(n log n).
- `valid`, expected: a pass is valid on day `d` if it has started and has not ended before `d`. Every pass that ended before `d` has also started before `d`, so the count is `(first days <= d) - (last days < d)`. Sort the first days and the last days **separately** and use two binary searches per day. O((n + q) log n).
- The second idea also solves the first part: the count only goes up on a first day, so `most` is the largest count over all first days. The reference does this.
- Another way is to sort the days asked about too, and answer them during the sweep. It works when all of them are known in advance.

**How it is built up in an interview**
1. The peak alone. Ask what should happen when one pass ends on the day another starts, before any code is written.
2. Many days to look up, which makes one sweep per day too slow.

**Common wrong turns**
- Handling ends before starts on the same day, as for half-open meeting times. `[1, 4]` and `[4, 6]` then give 1 instead of 2.
- The same binary search for both arrays. It must be "at most `d`" for first days (`upper_bound`, `bisect_right`) and "less than `d`" for last days (`lower_bound`, `bisect_left`).
- Worrying that sorting the two arrays separately breaks up the pairs. Only the two counts matter, not which pass they came from.
- Removing duplicate passes with a set.
- Answering the days in sorted order and forgetting to put the answers back in the order asked.

**Hint ladder**
1. On which days can the number of valid passes go up?
2. For one day `d`, which passes are *not* valid? Split them into two groups.
3. Can you count each group without looking at every pass?

**Follow-ups**
- Return the days on which the peak is reached, as ranges. (Sweep, and note the stretches where the count equals the peak.)
- Passes are sold and cancelled between the questions. (A Fenwick tree over compressed days if all days are known in advance: add 1 at `first`, subtract 1 at `last + 1`, and a prefix sum answers a day. Otherwise a balanced tree with subtree sums. The peak needs a segment tree with range add and maximum.)
- All days lie in one year. (A difference array and its prefix sums: O(1) per question, no sorting.)
- The passes do not fit in memory. (External sort of the two lists of days; then one merge with the sorted questions.)
