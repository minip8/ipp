**Approaches**
- Try every stretch and keep the counts in a set: O(n^2) with a running count, too slow for 10^5 seats.
- Expected: every count between the smallest and the largest possible one can be reached, so the answer is `largest - smallest + 1`. Give each `D` the value +1 and each `U` the value -1. Changing a stretch changes the count by the sum of its values. The largest gain is a maximum subarray, the largest loss is a minimum subarray, and both may be empty. Kadane finds both in one pass: O(n) time, O(1) space. The answer is `gain + loss + 1`.

**Why there are no gaps**
Take the best stretch and build it up from nothing, one seat at a time. Each step changes the sum by exactly 1, from 0 to the largest gain, so every value in between occurs on the way. The same holds for the largest loss.

**Common wrong turns**
- Looking only for the longest run of equal seats. Crossing a few seats of the other kind can pay off: in `DDDUDDD` the whole row gains 5, the longest run only 3.
- Forgetting that the row may stay as it is. In `U` the counts are 1 and 0.
- Forcing Kadane to take at least one seat. In a row of only `U` the largest gain is then -1 instead of 0.
- Counting stretches or resulting rows instead of counts.

**Hint ladder**
1. How does the count change when one more seat is added to the stretch?
2. If the count can rise by 5, can it rise by 3?
3. So which two numbers do you need, and which known problem gives each of them?

**Follow-ups**
- Return a stretch that gives exactly `c` seats up. (Build up the best stretch in the right direction from its start, and stop when the count is `c`.)
- The stretch must have exactly `k` seats. (A sliding window. Moving it by one seat changes the sum by -2, 0 or 2, so the possible counts go up in steps of 2.)
- The usher may make two passes over separate stretches. (There are still no gaps; find the best sum of at most two disjoint subarrays, in both directions.)
- Seats are worth different amounts and you want the different totals. Why does the argument fail? (A step can now jump by more than 1.)
