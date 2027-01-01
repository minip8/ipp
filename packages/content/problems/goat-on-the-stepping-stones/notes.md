Two observations carry the problem, and both should be said aloud:
- **Use every dry stone.** `(a + b)^2 >= a^2 + b^2`, so landing on a stone on the way never costs more than jumping over it, and it makes the jumps shorter. For a fixed water level there is nothing to choose.
- **Higher water never helps.** It only takes stones away.

**Approaches**
- For every level that matters (the heights), find the cheapest path over the dry stones with dynamic programming: O(n^2) per level, O(n^3) in all.
- With the first observation a level is checked in one pass over the stones in order of position: O(n). Trying all heights is then O(n^2).
- Expected: with the second observation, binary search for the highest level that works. Sort by position once, then about 30 passes, or 17 when searching over the sorted heights. O(n log n).
- Without binary search: start with all stones in a doubly linked list by position and the cost of using them all. Take them away from low to high. Removing a stone with gaps `a` and `b` beside it adds `2ab` to the cost and makes a gap of `a + b`. The first stone whose removal breaks a limit gives the answer, its height. Sorting is the only part that is not linear.

The answer is always the height of some stone, except in the special cases: between two neighbouring heights the same stones are dry.

**Special cases**
- `-2`: no stones needed, which means `width <= reach` and `width^2 <= energy`. Check this first, since otherwise the search has no upper end.
- `-1`: the check fails with all stones.

**Common wrong turns**
- Searching for the cheapest path with Dijkstra or dynamic programming for a fixed level. It works, but it is far too slow, and it misses the first observation.
- Forgetting the last jump to the far bank, or the first from the near one.
- Not sorting by position.
- Taking a stone with its top exactly at the water level as wet. The statement says it is dry.
- 32-bit overflow: one jump can cost 10^18. The sum is at most `width^2`, so 64 bits are enough.
- Stopping at the first stone, from low to high, that the goat "needs" for its longest jump, without looking at the energy.

**Hint ladder**
1. Fix the water level. Which of the dry stones should the goat use?
2. Compare one jump of 5 with a jump of 2 and a jump of 3.
3. If the goat can cross at level 20, what do you know about level 19?
4. Which levels can be the answer at all?

**Follow-ups**
- A jump of `d` costs `d` instead. (All paths cost `width`, so only the longest jump matters.)
- Every jump also costs a fixed amount. (Now more stones can be worse. For a fixed level it is a shortest-path problem: `cost[j] = min over i of cost[i] + (x_j - x_i)^2 + c`, which the convex hull trick solves in linear time without the jump limit.)
- The water rises by one centimetre with every jump. (The level now depends on the number of jumps, so the state needs position and jumps, and using every stone may be wrong.)
- Answer many goats, each with its own `reach` and `energy`. (Take the stones away once and record the longest gap and the cost after each height. Both only grow, so each goat is a binary search.)
