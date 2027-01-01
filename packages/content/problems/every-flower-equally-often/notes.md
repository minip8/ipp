**Approaches**
- Try every set of changes: hopeless beyond a few flowers.
- Expected: count the kinds, then try every target `f` from 1 to the largest count. For a fixed `f` the kinds are independent: a kind with count `c` costs `min(c, |c - f|)`, either all out or brought to `f`. At most 26 additions per target, so about 26 n steps in all.
- Better: only the counts that occur are worth trying as `f`, which leaves at most 26 * 26 steps after counting.

**Why a target that is one of the counts is enough**
Look at the cost of one kind while `f` grows: it falls to 0 at `f = c`, rises until `f = 2c`, then stays at `c`. The sum of such curves is made of straight pieces. It can only have a lowest point where some curve bends upwards, and that happens only at `f = c`. Below the smallest count the sum falls, and above the largest count it never falls.

**Common wrong turns**
- Using the average or the median count as the target. With counts 1, 1, 1, 9 the average 3 costs 9 and the median 1 costs 8, but the target 9 costs only 3.
- Only ever taking flowers out. With counts 5, 5, 4 one added flower is enough.
- Forgetting that a whole kind can go: with counts 1, 8, 8 the answer is 1.
- Trying targets by editing the string, or counting it again for every target: O(n^2).
- Worrying about kinds that are not in the bunch. Adding a new kind costs `f` and never helps.

**Hint ladder**
1. Does the order of the flowers matter? What is left of the input if it does not?
2. Suppose every kind that stays must occur exactly three times. What does each kind cost?
3. Which targets are worth trying?

**Follow-ups**
- Return an even bunch that needs the fewest changes, keeping the order of the flowers that stay.
- A change may also swap one flower for another kind. (For a fixed `f`, choose which kinds stay. Too many in one kind pay for too few in another, so the cost is the larger of the two sums: flowers too many, whole kinds included, and flowers too few. Try every number of kinds that stay, keeping the most frequent ones. A new kind still never helps: it only adds to the second sum.)
- Any number of kinds `k`, such as words instead of letters. (Sort the counts and use prefix sums: for a target `f`, the counts up to `f / 2` go out, those up to `f` are filled up and the rest are cut down. O(k log k).)
- Flowers arrive one at a time and the answer is wanted after each. (Keep the counts; each answer takes 26 * 26 steps.)
