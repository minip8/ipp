**Approaches**
- Scan for the brightest lamp before every press: O(n * presses), too slow at 10^5 of each.
- Expected: a max-heap. Take the brightest lamp, halve it, put it back, `presses` times. O(n + presses log n), and it can stop early once the brightest lamp is at 0.

**Why the brightest lamp is always right**
A press on a lamp at `b` saves `b - floor(b / 2) = ceil(b / 2)`, which is never less for a brighter lamp. The savings of one lamp never grow from press to press, so a big saving is never hidden behind a small one. Taking the largest saving on offer each time therefore collects the `presses` largest savings of all.

**Common wrong turns**
- Sorting once and pressing the `presses` brightest lamps once each: a lamp that was halved can still be the brightest.
- Rounding the wrong way. In `b -= b / 2` with whole numbers the lamp at 9 stays at 5, not 4.
- Python's `heapq` is a min-heap. With negated values, `-9 // 2` is `-5`; halve the positive number and negate it again.
- A 32-bit sum: the total can reach 10^14.

**Hint ladder**
1. With a single press left, which lamp do you choose?
2. Can it ever pay to press a lamp now because of what its next press would save?
3. After a press one value changes. Which structure gives you the new largest value quickly?

**Follow-ups**
- `presses` up to 10^18. (A lamp at up to 10^9 is at 0 after at most 30 presses, so stop when the largest is 0. That still allows 30 n steps.)
- Avoid the heap. (Savings are numbers up to 5 * 10^8: list at most 30 savings per lamp and take the `presses` largest with a selection algorithm, O(30 n).)
- A press takes a third off, or a different share for each lamp. (Use the saving as the key of the heap, not the brightness. The greedy choice still holds if the savings of each lamp never grow.)
- A button that removes 1 at first and 10 on the second press. (Savings can grow, so the greedy choice fails: it becomes a knapsack over the lamps.)
