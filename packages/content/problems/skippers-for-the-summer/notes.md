There is no trick here. Look at how the candidate names things, splits the work and tests the limits.

**Approaches**
- Go through the whole log again for every skipper: right, O(skippers * trips), too slow for a log with many names.
- Expected: one pass that keeps three totals per skipper: trips, sum of scores, recent trips. Then check the three rules for each skipper and sort the names. O(trips + names * log names).
- Compare without dividing: `sum >= minAverage * trips` and `100 * recent >= minRecentPercent * trips`. All values stay at or below 10^8 and fit in 32 bits.

**Common wrong turns**
- Rounding the average before comparing it: 449.5 becomes 450 and passes.
- `recent / trips * 100`. With integer division it is 0 unless every trip is recent. With floating point, 29 of 100 trips gives 28.999999999999996, which fails a minimum of 29.
- `>` instead of `>=`.
- Averaging only the recent trips, or keeping a running average instead of the sum.
- Forgetting to sort, or returning names in the order of a hash map.

**Hint ladder**
1. Which numbers about one skipper do you need in order to decide?
2. Can you collect them for all skippers at the same time?
3. Can you check the average without computing it?

**Good questions from the candidate**
- Do exact matches pass? (Yes.) Can a name be missing or written in two ways? (Not here. In real data, agree on a rule.)
- Is the log in order of time? (No promise, and it does not matter.)

**Follow-ups**
- Trips keep arriving and the list is asked for often. (Keep the totals and update one skipper per trip. That skipper's membership in a sorted set can change either way.)
- "Recent" means within a year of today. (Trips then become old without any new event. Keep each skipper's recent dates in order and drop the old ones before answering.)
- A new rule is added every season. (Pass the rules as a list of small checks on the totals.)
- Also say why somebody was not invited.
- Which tests would you write first? (One skipper exactly at each limit and one just below it, one rule at a time; a skipper with a single trip; nobody invited.)
