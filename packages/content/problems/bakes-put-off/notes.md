**Approaches**
- Try every set of bakes: exponential.
- Each time the store goes negative, scan the bakes done so far for the largest: right, but O(n^2).
- Expected: walk through the list with the amount in the store and a max-heap of the bakes done so far. When the amount goes negative, take the largest bake out of the heap, add its flour back and count one. O(n log n).

**Why it works**
- When the store first goes negative, at least one bake up to here must be put off. Whichever it is, the count is one, and the largest leaves the most flour for everything that follows. Swapping another choice for the largest never makes a later amount smaller.
- One bake is always enough: the amount was not negative before this bake, and the one taken out is at least as large as this bake.
- Taking out an earlier bake only raises the amounts between it and now, so nothing behind us breaks.
- The end of the month is safe: the bakes put off only bring the amount down, and it ends at the sum of the list, which is not negative.

**Common wrong turns**
- Putting off the bake that made the amount negative. `[6, -5, -1, -1, -1, 3]` then costs 2 instead of 1.
- Sorting all bakes first and putting off the largest of the whole month: a large bake after a large delivery may do no harm.
- Putting the bake in the heap only after the check, so that the current bake can never be the one put off.
- 32-bit overflow: the amount can reach about 10^14.
- C++ and Python heaps point in opposite directions. In Python the negative numbers can go into the min-heap as they are.

**Hint ladder**
1. Walk through the month. What do you know at the first moment the store goes negative?
2. You must put off one of the bakes so far. Which one helps the rest of the month most?
3. Which structure gives you that bake quickly, again and again?

**Follow-ups**
- Return which bakes are put off: keep positions in the heap next to the amounts.
- The store starts with some flour: start the amount there. Nothing else changes.
- The bakes may need more flour than is delivered: then the last amount is negative in every order, so the answer is "impossible". Check the sum first.
- Put off as few kilograms as possible instead of as few bakes. The greedy no longer works: with one delivery, then many bakes, then a large delivery, it is the subset-sum problem.
