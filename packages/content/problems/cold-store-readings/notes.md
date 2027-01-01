**Approaches**
- Keep the last `size` readings and sort a copy for every report: O(size log size) per report.
- `average`: a queue and a running sum. Add the new reading, subtract the one that drops out.
- `highest`: a queue of candidates with values from large to small. A new reading removes every candidate from the back that is not larger, since those are older and can never be the largest again. The front is the answer. Each reading enters and leaves once, so this is O(1) per `record` on average.
- `steadyAverage`: split the readings that count into the `drop` largest (**top**) and the others (**rest**), and keep the sum of the rest. Each `record` moves at most a couple of readings between the two.
  - Ordered sets of `(value, number)` in C++: the reading that drops out is found and erased in O(log size).
  - Two heaps in Python: top with its smallest first, rest with its largest first. A heap cannot remove from the middle, so mark the old reading as gone and skip it when it reaches the front.

**Keeping the split right**
1. Remove the reading that drops out from its part. If it was in top and the rest is not empty, the largest of the rest moves up.
2. Put the new reading into top. If top now has more than `drop` readings, its smallest moves to the rest.

After this every reading in top is at least as large as every one in the rest, and top has `min(drop, count)` readings. The order of the two steps can be swapped if both sizes are put right at the end.

**How it is built up in an interview**
1. `average` alone.
2. `highest` in constant time.
3. Leaving out the `drop` largest. With `drop = 0` it must agree with `average`, which makes a good check.

**Common wrong turns**
- One variable for the largest reading. It is useless once that reading drops out.
- Removing candidates by value only: with equal readings the wrong one may go. Store the reading's number too.
- With lazy heaps, using `len(heap)` as the number of readings. Gone readings are still in there, so count separately.
- Reading the front of a heap without first skipping readings that are gone.
- Dividing by `drop` less than `size` while the window is still filling up.
- Rounding: C++ and Java divide towards zero, so a negative mean that is not whole comes out one too high.
- Computing the steady mean as the whole sum minus the largest reading: only right for `drop = 1`.

**Hint ladder**
1. Which reports need only a sum?
2. After a warmer reading arrives, which older readings can still become the highest?
3. If you already knew the `drop` largest readings, what could change when one reading comes in and one goes out?

**Follow-ups**
- Leave out the `drop` smallest as well. (Three parts instead of two, with the same moves at both borders.)
- The lazy heaps grow with readings that are gone. When does that matter, and what do you do? (Rising values bury old readings at the bottom of the rest, falling ones at the bottom of top, so the heaps grow with the number of calls, not with `size`. Rebuild a heap when more than half of it is gone: still O(log size) per `record` on average.)
- The window is the last ten minutes instead of the last `size` readings. (Keep times; several readings may drop out at once, also when a report is asked for and nothing new has come in.)
- Readings are whole numbers in a small range. (A Fenwick tree with the count and the sum per value: no heaps, and `drop` can change per call, but the steady mean then takes logarithmic time.)
- One thread records and many ask for reports. (Work out all three results in `record` and publish them together, so a report never sees half an update.)
