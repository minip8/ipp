**Approaches**
- Try every subset: O(2^n).
- Subset-sum table over `1..max`: O(n * max), hopeless with weights up to 10^9. A good first answer if the candidate says so.
- Expected: sort, and keep `reach`, the largest number such that every total from 1 to `reach` can be made with the weights seen so far. For the next weight `w`:
  - `w <= reach + 1`: every total up to `reach + w` can now be made, so `reach += w`.
  - `w > reach + 1`: the answer is `reach + 1`.

  If no weight leaves a gap, the claim is true. O(n log n).

**Why it works**
With `w` added, the old totals `0..reach` and the same totals plus `w` give `0..reach` and `w..reach + w`. These two ranges leave no hole between them exactly when `w <= reach + 1`. If `w` is larger, so are all weights after it, and the smaller ones together make exactly `reach`, so `reach + 1` is out of reach for good.

**About the range**
Ask what should be returned when everything in the range can be made; the original question leaves it open, and here it is `-1`. The gap found is always below `w`, so it is always inside the range. If there is no gap, `reach` ends as the sum of all weights, which is at least the heaviest one.

**Common wrong turns**
- Returning the sum plus one when there is no gap: that is the answer without the upper limit.
- `w > reach` instead of `w > reach + 1`. Even a box with the single weight 1 then counts as a false claim.
- Looking for the smallest number not in the array: with `[1, 2, 4]`, 3 is not in the box but can be balanced.
- 32-bit overflow: `reach` can be far larger than the heaviest weight, up to 2 * 10^13. Stopping once `reach` is at least the heaviest weight also avoids it.

**Hint ladder**
1. What must be in the box for 1 gram to be possible?
2. Say you can balance everything from 1 to 10. What does a weight of 7 add? Of 11? Of 12?
3. In which order should you look at the weights?

**Follow-ups**
- Without the upper limit, what is the answer for a true claim? (The sum plus one.)
- What is the smallest number of weights to add so that everything from 1 to `n` can be balanced? (Whenever there is a gap, add a weight of `reach + 1`.)
- The weights may also go on the item's pan. What is the best set of four weights? (1, 3, 9, 27 balances everything up to 40.)
- Avoid the full sort. (Group the weights by their highest bit, and keep each group's sum and smallest weight. Once every lighter group is taken and `reach` is at least `2^b - 1`, only the smallest weight of group `b` can leave a gap: after it is added, `reach` is at least `2^(b+1) - 1`. O(n) with 30 groups.)
