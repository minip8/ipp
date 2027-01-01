**Approaches**
- A table over (dances learned, dances done): right, but `total` goes up to 10^9.
- Expected: fix how many dances are learned. If it is the first `i`, each of them is danced at least once, which costs the sum of `learn[j] + dance[j]` over them. The other `total - i` dances should all be the quickest one learned. So the cost is `first[i] + (total - i) * quickest[i]`. Walk through `i = 1 .. min(n, total)` with a running sum and a running minimum and keep the best. O(n) time, O(1) extra space.

**Why the order within the evening does not matter**
The cost depends only on how often each dance is danced. Learning all `i` dances first and repeating afterwards is always allowed, so nothing is lost by it.

**Common wrong turns**
- Letting `i` go beyond `total` without a thought: every learned dance has been danced, so that is not a real plan. (It does no harm here. Each dance beyond `total` adds `learn + dance` and takes off one `quickest`, so the formula never falls below its value at `i = total`.)
- Stopping at the first `i` that is worse than the one before. A slow dance can stand in front of a very quick one, so the cost can rise and then fall again.
- Repeating the dance with the smallest `learn + dance`. Only `dance` counts for repeats.
- Skipping a dance with a large `learn`: the order of the list is fixed.
- 32-bit overflow. The answer can be over 10^18, which still fits in 64 bits.

**Hint ladder**
1. Suppose somebody tells you that you will learn exactly the first three dances. What is the best plan now?
2. Which parts of that cost change when it is four dances instead of three?
3. How many dances can you learn at most?

**Follow-ups**
- Return how many dances to learn as well; on a tie, the fewest.
- Many values of `total` for the same list. (For a fixed `i` the cost is a straight line in `total`, usable from `total = i` on. The slopes never rise with `i`, so the lines can be added to a convex hull in order, with the queries sorted by `total`. O((n + q) log) in all.)
- Dances may be learned in any order. (Now the repeated dance `r` can be chosen freely. Learning another dance `j` pays off only if `learn[j] + dance[j] < dance[r]`. For each `r`, sum the cheapest such first times with sorted values and prefix sums, and repeat `r` for the rest.)
- Each dance may be danced at most `c` times. (The repeats fill the quickest learned dances, `c - 1` at a time. Keep the learned dances in a Fenwick tree over the sorted `dance` values, with counts and sums, and ask it for the sum of the smallest few.)
