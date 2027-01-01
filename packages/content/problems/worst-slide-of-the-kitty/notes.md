**Approaches**
- Every pair of days: O(n^2), too slow for 10^5 days.
- Expected: one pass. Keep the day of the highest balance so far. For each day `j`, the best slide that ends there starts at that high, so compare `high - balance[j]` with the best loss. O(n) time, O(1) memory.

**Why the tie rule needs no extra work**
Move the high only when the balance is strictly higher, and replace the answer only when the loss is strictly larger. That gives the first day `j` on which the largest loss is reached, and the first day that has the high before it. Two slides with the same largest loss must start at the same balance if the later-ending one starts before the first one ends (otherwise one of the two starts would give an even larger loss), so no later answer can have a smaller `i`.

**Common wrong turns**
- Taking the highest and the lowest balance of the whole list: the low may come first.
- Returning the day of the last high instead of the high that belongs to the best loss. The day must be stored together with the loss.
- Starting the high at 0: wrong when every balance is negative.
- Dividing by the high. The loss is a difference; a ratio means nothing when the balance can be zero or negative.
- 32-bit overflow: the loss reaches 4 * 10^9.

**Hint ladder**
1. Fix the last day of the slide. Which first day is best for it?
2. What do you have to remember about the days so far to know that day at once?
3. When exactly may the remembered day change, given the rule for ties?

**Follow-ups**
- The best gain instead of the worst loss: the same pass with the lowest balance so far (one purchase and one sale).
- Balances arrive one at a time and the answer is wanted after each: the pass already works that way.
- On which day is the loss made good again? Walk on from `j` to the first balance at or above `balance[i]`.
- The worst slide within any range of days, for many ranges: a segment tree whose nodes hold highest, lowest and worst slide.
- Fewest coins for an amount, which was asked in the same round: dynamic programming over the amounts.
