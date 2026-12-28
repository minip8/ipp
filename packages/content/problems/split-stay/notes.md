**Approaches**
- Naive: for each ordered pair try each night to switch. O(homes^2 * nights), and it checks the same homes again and again.
- Expected: summarise each home by two numbers. `reach[i]` is the last night of its unbroken run starting at `first` (or `first - 1`), and `from[i]` the first night of its unbroken run ending at `last` (or `last + 1`). The pair (a, b) works exactly when `reach[a] >= first`, `from[b] <= last` and `from[b] <= reach[a] + 1`. O(entries + homes^2).

**Why the overlap rule is right**
- We need k with first <= k < last, k <= reach[a] and k + 1 >= from[b]. So k ranges over [max(first, from[b] - 1), min(last - 1, reach[a])], which is non-empty exactly under the three conditions (last > first covers the rest).

**Common wrong turns**
- Letting a home pair with itself.
- Sorting nights and forgetting the repeats when counting a run.
- Building an array of size `last`: nights go up to 10^9. Walk the run in a set; its length is limited by the number of entries.

**Hint ladder**
1. For a home used first, which of its free nights matter?
2. Can you describe each home by one number for each role?
3. When do a run from the front and a run from the back meet?

**Follow-ups**
- At most m moves. (Greedy: from each night take the home that reaches furthest.)
- Prices per night: the cheapest split.
- A search service for this: precompute runs per home, index by start night.
