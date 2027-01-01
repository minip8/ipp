**Approaches**
- Every pair of days: O(days^2) time, O(1) space.
- For each day, store the cheapest fare home from that day on, then scan the days of departure: O(days) time and O(days) space. Right, and a fair step on the way.
- Expected: scan the days of the return once. On day `j`, the fare out on day `j - nights` becomes available. Keep the cheapest fare out so far and try it with `back[j]`. O(days) time, O(1) space.

**Why it is enough**
For a fixed day of return, the best trip uses the cheapest fare out among all days that are early enough. That set only grows as the day of return moves on, so one number holds its minimum.

**How it is built up in an interview**
1. `nights = 0`: both on the same day is allowed.
2. `nights = 1`: the return is strictly later. With a single day there is no trip, so ask what to return.
3. Any number of nights.

It is the well-known "buy once, sell once" problem turned round: there the later number should be large, here both should be small.

**Common wrong turns**
- Adding the smallest number of each list, without looking at the order of the days.
- Taking the cheapest fare out of all and then the best return after it. That day may be too late for any cheap return, or for any return at all.
- Updating the cheapest fare out after trying the return when `nights = 0`, or before it when `nights = 1`.
- Starting the loop at day `nights` without thinking about `nights >= days`. (A plain loop runs zero times, which is fine as long as the result then is `-1`.)
- Using 0 as "nothing found yet". A fare can be 0.

**Hint ladder**
1. Suppose you come home on day `j`. Which day would you leave?
2. What changes in that answer when you come home on day `j + 1`?
3. How much do you need to remember from the earlier days?

**Follow-ups**
- Return the two days as well. (Remember the day with the cheapest fare out, and agree on ties.)
- At most `most` nights too. (Fares out now also become too old: a sliding window minimum with a monotonic queue, O(days) time and O(most - nights + 1) space.)
- Several ferry companies, each with its own two lists. (If companies can be mixed, take the cheapest fare of each day first. If both legs must be with the same one, run the scan per company.)
- The fares arrive one day at a time and the best trip so far is asked for after each. (The same scan works, but it needs the last `nights` fares out in a queue.)
- Two trips, the second starting after the first has ended. (Best trip within the days up to `j`, and best trip within the days from `j + 1` on; the second by the same scan from the other end.)
