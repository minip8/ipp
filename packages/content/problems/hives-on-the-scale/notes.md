**What this is testing**
Changing working code without changing its results: find where the time goes, keep the exact rules, and prove that old and new agree.

**Where the time goes**
- `summary` looks through all rows so far for every entry, and copies each row to do it: O(entries * hives).
- `entriesOf` goes through the whole log once for each hive, and gets a copy of it.
- `advance` on a list walks from the front, so each of the small loops is quadratic in the number of entries of a hive.
- `repeats` searches all earlier entries for every entry.
- The final sort picks the largest row again and again: O(hives^2).

**Expected solution**
One pass over the log. A hash map leads from the hive to its running totals, with its last position, weight and change; a hash set of (hive, weight) pairs answers "shown before?". Then one stable sort. O(n + h log h).

**What has to stay the same**
- **Ties.** The selection takes the first of equal rows, so hives of equal roughness stay in the order of their first entry. `std::sort` does not promise that: use `stable_sort`, or the first position as a second key. The order of a hash map is no help either.
- **Turns.** `(x ^ y) < 0` is true when exactly one of the two changes is negative. A change of 0 therefore counts as a rise: down and then level is a turn, up and then level is not. `x * y < 0` is different, and can overflow.
- **Squares.** A change can be 50,000, and its square does not fit into an `int`. `pow` worked in `double`. All sums stay below 2^53, so the given code is exact and `long long` gives the same.
- `sqrt` in the comparison changes nothing: for sums up to 5 * 10^14 the roots of different integers are different doubles.
- `more & ~(more >> 31)` is `max(more, 0)`, and `-~count` is `count + 1`.
- An empty log gives no rows.

**Common wrong turns**
- Only removing the copies, or turning lists into vectors: a good first step, but still quadratic.
- Making one part fast and not measuring again.
- "Cleaning up" a rule along the way, such as no turn at a change of 0.

**Hint ladder**
1. Which line runs most often for 200,000 entries of one hive? And for 200,000 different hives?
2. What must you remember about a hive to handle its next entry?
3. Two hives are equally rough. Which comes first in the given code, and does your sort keep that?

**Follow-ups**
- How do you show that the two versions agree? (Keep the old one and compare them on many small random logs with few hives and few weights, so that ties and repeats are common.)
- What costs most now? (Hashing and cache misses. Hive numbers could be made dense once; a flat table or sorting by hive avoids one allocation for each node.)
- New entries keep arriving and the table is read often. (Keep the totals; order only when asked, or keep an ordered set.)
- Could it run in parallel? (Split by hive, not by position: the totals of a hive depend on its previous entry.)
