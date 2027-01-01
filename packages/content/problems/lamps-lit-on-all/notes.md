**Approaches**
- Try every choice of `k` counters and every way to spread the presses: only for tiny inputs.
- Try every score from the top down with the check below: right, but there can be about 2 · 10^9 scores.
- Expected: build the score from the highest bit down. Keep a bit if `k` counters can show all the bits kept so far plus this one within the budget. 31 checks of O(n log n), or O(n) with a selection algorithm.

**The check.** For a set of bits `mask`, a counter at `a` has to reach the smallest number `>= a` that contains `mask`. If `a` already contains it, that costs nothing. Otherwise let `b` be the highest bit of `mask` that `a` lacks: everything above `b` stays, bit `b` is switched on, and below it only the bits of `mask` remain. The cost is `(mask below 2^(b+1)) - (a below 2^(b+1))`. Add up the `k` smallest costs and compare with `presses`.

**Why greedy works.** A high bit is worth more than all lower bits together, and counters that contain a mask also contain every part of it, so a failed bit cannot become possible once more bits are required.

**Common wrong turns**
- Picking the `k` largest numbers. With `[7, 7, 8]`, `k = 2` and no presses the best pair is 7 and 7.
- Settling on `k` counters after the first bit. 8 and 12 both have the lamp for 8, but only 12 also has the one for 4. Every check looks at all counters again.
- Carrying the raised numbers over from one bit to the next, or adding up a price per bit. Going from 7 to 8 switches off three lamps, so each check starts from the original numbers.
- Binary search on the score: with a single counter at 8 and no presses, mask 8 works and mask 7 does not.
- Starting at the highest bit of the largest counter: presses can reach a higher one.
- 32-bit overflow when the costs are added up.

**Hint ladder**
1. Which matters more: one high lamp or all the lamps below it?
2. Suppose I tell you which lamps must be lit. How would you find out whether that is possible?
3. What is the next number from 9 upwards that has the lamps for 4 and 2 lit? How do you find it without counting up?
4. Which `k` counters do you take for a given set of lamps?

**Follow-ups**
- Return the presses for each counter as well. (Run the check once more for the final mask and keep the indices.)
- No counter may be pressed more than `c` times. (A counter that costs more than `c` cannot be used for that mask; fewer than `k` left means no.)
- Given a target score, return the fewest presses needed for `k` counters that all have its lamps lit. (One check.)
- Millions of counters. (Replace sorting by selection; the checks can run on parts of the data, each returning its `k` smallest costs.)
