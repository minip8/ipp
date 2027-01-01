**Approaches**
- Search over tunnels with backtracking or BFS: right, and a fair first answer, but the number of reachable strings is exponential.
- Memoised matching, O(n^2): `ok(i, j)` says whether the carts of `before` from `i` on can become those of `after` from `j` on. It works, but only one pair of carts can ever match, which leads to the next step.
- Expected: two pointers, O(n) time and O(1) space. Carts never pass, so the k-th cart of one string is the k-th cart of the other. The answer is true exactly when both have the same carts in the same order, no `L` has moved right and no `R` has moved left.

**Why this is enough.** Ask for it. Carts next to each other that move towards each other (`R` then `L`) stop at places that are in order in `after`, so they never collide. In a run of `R` carts move the rightmost first, in a run of `L` carts the leftmost first. An `L` followed by an `R` only move apart.

**Common wrong turns**
- Comparing the strings without the blanks and forgetting the positions, or the other way round.
- Comparing the two counts of each letter instead of their order.
- Stopping when one string runs out of carts while the other still has some.
- Building new strings in a loop, which makes it quadratic.

**Hint ladder**
1. What about the carts can never change, whatever you do?
2. Which cart of `after` must the first cart of `before` be?
3. When can that one cart get to its new place, and can another cart be in its way?

**Follow-ups**
- Return the smallest number of moves. (Every cart moves straight to its place, so it is the sum of the distances.)
- List the moves in a valid order.
- `before` may contain `?`, which is a cart of unknown kind or an empty place. Can it still become `after`?
- The tunnel is a ring.
