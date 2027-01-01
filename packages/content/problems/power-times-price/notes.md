**Approaches**
- Expand both lists and multiply second by second. Right, but there can be 10^9 seconds.
- For every second of one list, find the matching run of the other. This has the same problem.
- Expected: two pointers, one per list, each with the seconds left in its current run. Take `step = min(left in power, left in price)`, add `power * price * step`, subtract `step` from both, and move on in every list whose run is used up. Each step finishes at least one run, so there are at most `n + m - 1` steps. O(n + m) time, O(1) extra space.
- Also fine: turn both lists into end times and walk through the merged end times.

**Common wrong turns**
- Moving only one pointer when both runs end at the same second. The next step then has length 0, which is harmless in some versions and an endless loop or a skipped run in others.
- Changing the run lengths in the input lists to keep track of what is left. Ask whether the caller would expect that.
- 32-bit overflow. One step alone can be 1000 * 1000 * 10^9 = 10^15. In C++, `power * price * step` has to be 64-bit before the last multiplication.
- Comparing every run with every run: correct with start times, but O(n * m).

**Hint ladder**
1. Write the two lists of the example under each other. For how long does nothing change?
2. What do you need to remember about the run you are in when only the other list moves on?
3. What decides which list moves on? Can it be both?

**Follow-ups**
- The sibling question stores only the non-zero entries as `(index, value)` pairs sorted by index. Two pointers again: move the smaller index, and multiply when they are equal.
- One of those lists is far longer than the other, `s` against `l` entries. Look up each entry of the short list in the long one by binary search, starting after the last match: O(s log l). When is that better than O(s + l)?
- Return the cost per second as runs instead of the total, with as few runs as possible. Merge a new run into the last one if the product is the same.
- Many questions about the cost from second `a` to second `b`. Build the merged runs once with running totals, then use two binary searches per question.
- The two lists do not cover the same time. What should happen with the rest: an error, or zero?
- The runs arrive as two streams. How much has to be kept in memory if one is far ahead of the other?
