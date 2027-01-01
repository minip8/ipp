**Approaches**
- Try every half: exponential, useful only as a check.
- `best[i][j]`, the least total for the first `i` helpers with `j` of them packing: O(n^2), right but too slow at the limits.
- Expected: let everybody pick, then move half of them to packing. Moving helper `i` changes the total by `pack - pick`, whatever the others do, so move the half with the smallest differences. O(n log n) by sorting.
- Only the set of smallest differences matters, not their order, so quickselect (`nth_element`) gives O(n) on average.

**Why it works**
The total is `sum(pick)` plus the sum of `pack - pick` over those who pack. The first part is fixed. The second is a sum of exactly half of the differences, and the smallest such sum takes the smallest ones.

**Common wrong turns**
- Giving everyone their faster job and repairing the counts afterwards without a rule for whom to move.
- Sorting by `pick` or by `pack` alone. What counts is how much a helper loses by switching.
- Sorting by the ratio `pack / pick`: the total is a sum, so differences count. With `[[1, 3], [100, 150]]` the ratio sends helper 1 to pack (151), but helper 0 should (103).
- 32-bit overflow: the total reaches 10^14.

**Hint ladder**
1. Suppose everybody picks. What is the total?
2. One helper switches to packing. By how much does the total change, and does that depend on the others?
3. Half of them have to switch. Which ones?

**Follow-ups**
- Exactly `k` helpers must pack: the same with the `k` smallest differences.
- At least `k` must pack: take the `k` smallest, then every further one that is negative.
- Return who does what, with ties going to the lower index: sort by (difference, index).
- Three jobs with a fixed number of helpers each: one difference per helper is no longer enough. Min-cost flow, or a table over the counts.
- Minimise the time of the slowest helper instead: binary search on that time, and check that nobody is too slow at both jobs and that at most half are too slow at each.
