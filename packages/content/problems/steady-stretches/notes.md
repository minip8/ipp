**Approach**
- Error of one stretch in O(1): with `m` readings, sum `S` and sum of squares `Q`, it is `Q - S²/m`. Prefix sums of the readings and of their squares give `S` and `Q` for any stretch.
- `best[p][i]` is the smallest total error of the first `i` readings in `p` stretches: the minimum over the start `j` of the last stretch of `best[p-1][j] + error(j, i)`. Store the best `j` and walk back from the end. O(k n²) time.
- Simplification: the squares add up to the same total for every split, so it is enough to make the sum of `S²/m` as **large** as possible. The prefix sums of the squares are then not needed.

**How it is built up in an interview**
1. `k = 2`: try every cut. With a fresh average each time this is O(n²); with prefix sums (or running sums from both ends) it is O(n).
2. Any `k`, as asked here.
3. Make the worst stretch as good as possible instead of the total (see the follow-ups).

**Common wrong turns**
- Cutting greedily, each time at the best single cut. For `[8, 0, 9, 3, 9]` the best first cut is before the last 9, but the best three stretches start at 0, 1 and 2.
- Computing the average of each stretch from scratch: O(k n³).
- Comparing variances, which are divided by the size, in place of sums of squares. That is a different question: ask the candidate which one they are solving.
- Whole-number division in `S²/m`, or 32-bit overflow in `S²`, which reaches 1.6 * 10^11.
- Allowing empty stretches, or fewer than `k`.

**Hint ladder**
1. Start with two stretches. What changes when the cut moves by one hour?
2. Multiply out the sum of `(x - average)²`. Which sums do you need?
3. Suppose you know where the last stretch starts. What is left to solve?

**Follow-ups**
- Is there a faster way than O(k n²)? Divide-and-conquer optimisation is often suggested, but it is **not** valid here: the best last cut can move to the left when a reading is added. For `[5, 0, 4, 5, 3]` and two stretches, the best second stretch starts at hour 2 for the first four readings and at hour 1 for all five. It is valid when the readings are sorted (one-dimensional k-means).
- Make the largest error of any stretch as small as possible. (Adding a reading never lowers the error of a stretch. So for a given bound, extend each stretch as far as the bound allows and count the stretches; then search for the smallest bound. This does not work for the variance, which can fall when a reading is added.)
- How would you choose `k`? (The total error never rises with `k`, so add a fixed price per stretch. With a price, the number of stretches drops out of the state: O(n²).)
- Readings with a large constant offset, such as 10^9 plus noise: what happens to `Q - S²/m` in floating point? (It cancels. Subtract the overall average first.)
