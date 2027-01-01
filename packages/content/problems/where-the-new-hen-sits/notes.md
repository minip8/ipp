**Key facts.** Count the hens in each box, and let `m` be the lowest empty box without a move.
- No move: `m` is always in the answer.
- A hen from a box above `m` can only go further up. Box `m` stays empty and everything below it stays taken, so this changes nothing.
- A hen that is **alone** in a box `v < m`: box `v` becomes empty and all boxes below it are still taken, so the answer is `v`, wherever she goes. She needs somewhere to go, so this works only for `v < n - 1`.
- A hen from a **shared** box `v < m`: nothing becomes empty. Only a move to box `m` matters. The answer is then the next empty box above `m`, the same for every such hen.

**Approaches**
- Try every hen and every target and look for the lowest empty box again: O(n^3). Only two targets matter for each hen, box `m` and any other one, which brings it down to O(n^2): still too slow for 10^5 hens.
- Expected: counts, then one pass: the boxes below `m` with exactly one hen (except box `n - 1`), then `m`, then the next empty box after `m` if some box below `m` is shared. O(n) time and memory, and the list comes out sorted.

**Common wrong turns**
- Forgetting the hen in box `n - 1`, who cannot move. It matters only if every box has exactly one hen: the answer is then `0` to `n - 2`, and `n`.
- Moving a lone hen from `v < m` to `m` and expecting a box above `m`: box `v` is empty now, and it is lower.
- Using a shared box **above** `m` to fill box `m`. That would be a move down.
- Taking `m + 1` as the last answer. Boxes after `m` can be taken already.
- Looking for the next empty box only up to `n - 1`: it can be box `n`, as in `[0, 0]`, where the answer is `[1, 2]`.

**Hint ladder**
1. Which box does the new hen take if you do nothing? Which hens can change that at all?
2. What happens when a hen leaves a box where she was alone? And one where she was not?
3. Which single target is worth trying for a hen from a shared box?
4. Try a henhouse in which each box has exactly one hen.

**Follow-ups**
- The hen may be moved in either direction. A lone hen in box `n - 1` can now move, and a hen from above `m`, or from a shared box below it, can fill `m`. If a box above `m` had only that one hen, it is empty afterwards and can be the next empty one.
- Each hen can move up by at most `d` boxes: a shared box `v < m` can fill `m` only if `m - v <= d`, so only the highest shared box below `m` has to be looked at. Lone hens are not affected, as one step is enough.
- Up to `k` moves, and only the highest possible box is asked for: fill the empty boxes from the lowest up, each with a spare hen from a box below it, until the moves or the spare hens run out.
- Hens come and go and the question is asked after every change: keep the counts, an ordered set of the empty boxes, and an ordered set of the boxes with one hen.
