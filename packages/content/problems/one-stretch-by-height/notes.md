**Approaches**
- Sort every stretch and keep the largest row: O(n · (n + k log k)). Right, and a good start.
- Expected: O(n) plus one sort. Ordering a stretch never makes the row larger, so look at the first position `p` that it changes: the first singer in the stretch with somebody shorter to the right of them *inside the stretch*. With `next[p]`, the position of the next shorter singer (monotonic stack), that is the first `p >= start` with `next[p] < start + k`.
  - A stretch that changes nothing gives the original row, which cannot be beaten.
  - Otherwise the stretch with the largest `p` wins: up to `p` its row is the original, and the other row already got smaller before that.
  - Of the stretches with the same `p`, the **leftmost** wins. A later one orders everything from `p` to a later end, which is what you get by ordering the earlier result once more, and ordering never helps.
  - So start at 0, find `p`, and jump to `start = p + 1`: every start in between also contains `p` and its shorter singer, so its first change is at `p` or before. Each position is looked at once.

**Common wrong turns**
- Stopping at "the rightmost first change" and taking the last stretch that has it. In the example the stretches at 2 and 3 both change position 3 first, and the earlier one is better.
- Taking the last stretch, or the one with the fewest pairs out of order.
- Looking for the next shorter singer without checking that they stand inside the stretch.
- Searching the stretch again for every start: O(n · k), too slow on a falling row if the minimum of the rest is recomputed each time.
- Forgetting that an already ordered stretch (always the case for `k = 1`) leaves the row as it is.

**Hint ladder**
1. Can putting a stretch in order ever make the row larger? What would be the best possible outcome?
2. For one stretch, which is the first position that changes? How do two stretches compare if those positions differ?
3. And if they are the same? Think of the later stretch as ordering the earlier result a second time.
4. What do you need to know about each singer to find that first position without sorting?

**Follow-ups**
- Heights may repeat. (Use the next *strictly* shorter singer; the rest of the argument holds.)
- Return the **smallest** row instead. (Now the earliest first change wins, then the smallest singer brought there. With the same first change `p`, a later stretch is at least as good, so take the last one that still has it.)
- The stretch may have any length of at least `k`. (Longer never helps: a stretch of length `k` with the same start is at least as large.)
