**Approaches**
- Every pair of equal tiles with a running sum: O(n^2), a fine first answer.
- Expected: prefix sums and a hash map. With `P[i]` the sum of the tiles before `i`, a walk from `l` to `r` scores `P[r + 1] - P[l]`. For a fixed `r`, the best `l` is the one with the smallest `P[l]` among the tiles up to `r` showing the same number. Keep that minimum per number while going right. O(n) time and space.

**Common wrong turns**
- Keeping the prefix at the **first** place a number appears instead of the smallest one. `[3, -8, 3, 6, -2, 3]` shows the difference.
- Starting the best score at 0: with only negative tiles the answer is negative.
- Updating the map after scoring, so that a single tile is never considered.
- Resetting the running sum when it drops below zero, as for the plain maximum subarray: the walk may have to cross a deep dip to reach its matching tile.
- 32-bit overflow. Scores reach 10^14.

**Hint ladder**
1. How do you get the score of one walk without adding up its tiles again?
2. Fix the tile you stop on. Which starting tiles are allowed, and which of them is best?
3. What do you have to remember about each number to answer that at once?

**Follow-ups**
- Drop the rule about equal ends, in O(1) extra space. (Maximum subarray: keep the best sum ending here.)
- At least two tiles, scoring first plus last **minus** everything between them, in O(n) time and O(1) space. (The score splits into `tiles[l] + P[l + 1]` and `tiles[r] - P[r]`. Go right over `r` and keep the best left part.)
- Return the walk itself, the shortest one if several score the same.
- The ends must differ by exactly `k` instead of being equal. (Look up `tiles[r] - k` and `tiles[r] + k`; for `k > 0` a single tile no longer counts.)
