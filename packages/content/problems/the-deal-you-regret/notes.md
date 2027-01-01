**Approaches**
- Go through all deals in the coin at every question: O(deals) per question, 2.5 * 10^9 steps for 10^5 lines in one coin.
- A heap ordered by loss has to be rebuilt whenever the value changes.
- Expected: a new value shifts the loss of **all** bought deals by the same amount, and that of all sold deals by the same amount the other way. So the order among the bought deals never changes, nor the order among the sold ones. Per coin, keep the bought deal with the highest price, the sold deal with the lowest price, and the value. A question compares two losses. O(1) per line.

**How it is built up in an interview**
1. Only purchases, with a fixed value.
2. The value moves. What changes in the answer?
3. Sales as well, then the rule for ties.

**Common wrong turns**
- Using the value at the time of the deal. The deal may even come before the first value.
- Multiplying by `count`. The loss is per coin, so only the sign of `count` matters.
- Replacing the stored deal only when the new one is strictly worse. With `>=` and `<=` the latest wins among equal prices.
- Forgetting the tie between the two sides: bought for 104 and sold for 96 both lose 4 at a value of 100. The larger index wins.
- Reporting a deal with a loss of exactly zero.
- Reading a value that is not known yet as 0. Every purchase then seems to lose its whole price. The answer is `-1` until the first value.

**Hint ladder**
1. Two purchases, for 104 and 101. Can the second ever be the worse one?
2. So which purchases can you forget?
3. Same question for sales. How many deals are left per coin?

**Follow-ups**
- Deals can be cancelled. (The forgotten deals matter again. Keep the bought and the sold deals of a coin in two ordered sets, or in two heaps from which cancelled deals are dropped when they reach the top.)
- The `k` worst deals. (They are among the `k` highest purchases and the `k` lowest sales; merge the two lists from the worst end.)
- The largest loss of the whole deal, `count` times the loss per coin. (Now purchases can overtake each other. Each deal is a straight line in the value, and the question is the highest line at one point: convex hull trick or Li Chao tree.)
