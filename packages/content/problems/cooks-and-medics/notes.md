**Approaches**
- For one `k`, try every number `x` of people who can do both, and fill up with the `k - x` cheapest cooks and the `k - x` cheapest medics. With sorted lists and prefix sums this is O(n) for one `k`, but O(n^2) for all of them.
- Expected: sort the people who can only cook and those who can only treat the sick. Pair them by rank: cheapest with cheapest, second with second, and so on. Each pair, and each person who can do both, is a **unit** that raises both counts by one. Sort all units by cost; the answer for `k` is the sum of the `k` cheapest units. O(n log n).

**Why it works**
- Fees are positive, so the best crew for `k` has nobody to spare. If `x <= k` of its members can do both, it has exactly `k - x` pure cooks and `k - x` pure medics, and these are the cheapest ones.
- The `j` cheapest cooks and the `j` cheapest medics are the first `j` pairs. Pair costs never fall from one rank to the next, so these are also the `j` cheapest pairs.
- So every best crew is a choice of `k` units, and every choice of `k` units is a ready crew. The `k` cheapest units are the best choice.

**Common wrong turns**
- Pairing in another way. With cooks for 1 and 5 and medics for 2 and 6, the pairs by rank cost 3 and 11. Pairing the cheapest cook with the dearest medic gives 7 and 7, and `k = 1` comes out as 7 instead of 3.
- Sorting everybody by fee and taking people until both counts are reached: this hires people who are not needed.
- Counting a cook without a partner as progress. Left-over cooks or medics never help.
- Returning fewer than `n` numbers, or `0` instead of `-1` for an impossible size.
- 32-bit sums. The total can reach 10^14.

**Hint ladder**
1. Suppose nobody can do both. What is the answer for each `k`?
2. Now suppose two people out of a crew of size `k` can do both. Who are the others?
3. What can take the place of one person who can do both?
4. How do you get from the answer for `k` to the answer for `k + 1`?

**Follow-ups**
- Also say whom to hire. Keep the indices with each unit. With this method the crew for `k + 1` is the crew for `k` plus one more unit, so nobody has to be sent home when the expedition grows.
- Different numbers: at least `a` cooks and `b` medics. Units no longer fit, but the first approach does: for every `x`, add the cheapest `max(a - x, 0)` cooks and `max(b - x, 0)` medics. With prefix sums that is O(n) after sorting.
- A third skill. Pairing breaks down: three people with the skills AB, BC and CA cover each skill twice, but they cannot be split into two groups that each cover all three. For small `k`, a table over the three counts, each capped at `k`, takes O(n * k^3).
- Fees can be zero or negative (somebody pays to come along). Zero changes nothing. Everybody with a negative fee should be hired first, even those without a skill, and then the counts no longer start equal.
