The judge cannot check the memory rule, and a solution that stores every number passes. Ask about memory yourself: getting from "store everything" to a fixed number of counters is the point of this question.

**Approach**
- Only the range of a number matters, not its value. Up to 10^15 there are 50 ranges: `[1, 2)`, `[2, 4)`, `[4, 8)`, and so on. Keep one counter for each.
- The range of `x` is its bit length minus 1, which is the position of its highest set bit.
- All numbers of a lower range are smaller than all numbers of a higher one. So for the median, walk up the ranges and add up the counters until the sum reaches `(total + 1) / 2`, rounded down. That is the median's rank, counted from 1.
- `add` is O(1), `middle` takes at most 50 steps, and memory is 50 counters and a total.

**How it is built up in an interview**
1. The exact median: two heaps, O(log n) per `add`, O(1) per query, O(n) memory.
2. The answer may be rough. What can be thrown away?
3. Constant memory.

**Common wrong turns**
- Keeping the two heaps and rounding the result: right, but the memory grows with the stream.
- Keeping a random sample or only the latest numbers. That gives a likely answer, not a certain one.
- Finding the range with a floating-point logarithm: `log2(2^49 - 1)` comes out as exactly 49 in double precision, one range too high.
- Taking rank `total / 2 + 1`, which is the larger middle one when the total is even.
- Returning the range with the highest counter. That is the most common range, not the median's.

**Hint ladder**
1. If you only had to tell the range of the median, would you need to know whether a number was 5 or 6?
2. How many ranges are there?
3. You know how many numbers fell into each range. In which range is the 100th smallest?

**Follow-ups**
- Make `middle` faster: remember the range of the median and how many numbers are below that range. Each `add` moves the median by at most one position in sorted order, so the remembered range moves to the next non-empty one at most. A 64-bit mask of the non-empty ranges finds that one in O(1).
- Why not the average of the two middle numbers? The counters are then not enough: 1 and 6 average 3.5, but 1 and 7 average 4, which is in another range, although 6 and 7 share a counter.
- A closer answer: split every range into 8 equal parts (ranges with fewer than 8 numbers need no more than one part per number). The answer is then off by less than an eighth, for 8 times the memory.
- Any other percentile: the same counters, another rank.
- Combine many sensors: add up their counters. Medians alone could not be combined.
- Only the last million sounds count: remember the range of each in a ring buffer, 6 bits per sound, and lower its counter when it drops out. This memory does depend on the window.
