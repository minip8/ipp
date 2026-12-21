**Approaches**
- Expected: sort by start, then sweep keeping the current merged block `[curStart, curEnd]`. An interval starting at or before `curEnd` extends the block to `max(curEnd, end)`; otherwise the block is finished: add its length and start a new one. O(n log n).
- Equivalent: event sweep (+1 at start, -1 at end) adding the distance between consecutive events while the count is positive.

**Common wrong turns**
- Summing lengths without merging (double counts overlaps).
- Extending with `end` instead of `max(curEnd, end)` when one interval contains the next.
- Overflow: total length up to 2·10^9 does not fit a 32-bit int.
- Mistaking touching intervals for overlapping: either merging them or not gives the same length here, which is a good question to ask the candidate.

**Hint ladder**
1. If the intervals were sorted by start, how would overlapping ones sit next to each other?
2. Walk the sorted list keeping one merged block; when does a block end?
3. Add each finished block's length; do not forget the last one.

**Follow-ups**
- Length covered by at least k intervals (event sweep with a count).
- Intervals arrive one by one and you must report the covered length after each (ordered map of disjoint blocks).
- Area of a union of rectangles (sweep line with a segment tree).
