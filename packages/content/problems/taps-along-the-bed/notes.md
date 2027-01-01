**Approaches**
- Try every way to split the plants into groups: exponential.
- Expected: sort. Each tap serves a run of neighbours in sorted order, and the best place for a tap is the mean of its run. Let `best[t][j]` be the least cost of the first `j` plants with `t` taps: the minimum over `i` of `best[t-1][i] + cost(i, j)`. With prefix sums of `x` and `x^2`, `cost = sum(x^2) - sum(x)^2 / m` for a run of `m` plants, in O(1). Total O(k n^2).
- Without the prefix sums each cost is O(n). A table of costs filled once is still fast enough; recomputing them inside the DP is O(k n^3), up to about 2 * 10^7 steps.

**Ask for the reasons**
- Why the mean? The cost of a tap at `p` is `sum (x - p)^2`. Its derivative is zero at the mean, and it is a parabola opening upwards. Put differently, the cost is the cost at the mean plus `m * (p - mean)^2`.
- Why not the median? The median minimises the sum of plain distances. In the example, a tap at the median 4 of `3, 4, 8` costs 17 and one at the mean 5 costs 14.
- Why runs of neighbours? Between two taps the nearest one changes only once, at the midpoint.
- Does a plant really use its nearest tap in the DP? The DP may consider groupings where it does not. Those only cost more, so they never beat the minimum.

**Common wrong turns**
- Using the median, learned from the version with plain distances.
- Cutting at the `k - 1` widest gaps. In `0, 3, 6, 10` with two taps the widest gap gives 18, but cutting in the middle gives 12.5.
- Rounding the mean to a whole metre.
- Forgetting to sort.
- Squaring a 32-bit sum: `sum(x)` reaches 10^6, so its square reaches 10^12.

**Hint ladder**
1. With a single tap, where does it go? Write the cost as a function of its position.
2. In sorted order, what do the plants of one tap look like?
3. If you knew which plants the last tap serves, what problem is left?
4. Can you get the cost of a run without walking through it?

**Follow-ups**
- Return the positions as well: store the chosen `i` and walk back.
- Thousands of plants: the best split point never moves left as `j` grows, so divide and conquer over `j` gives O(k n log n).
- Plain distances: the median, and a run's cost from prefix sums of `x` alone.
- Plants in a field with two coordinates: there is no order to sort by, and the exact problem is NP-hard. K-means repeats two steps, assign each point to its nearest centre and move each centre to its mean. Neither step raises the cost, so it stops, but perhaps at a local minimum. Talk about several starts and k-means++.
- How would you choose `k`? More taps never cost more, so the cost alone cannot decide.
