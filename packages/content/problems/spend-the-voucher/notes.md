**Approaches**
- All subsets: 2^36 is about 7 * 10^10, far too many.
- Table over amounts (knapsack): `voucher` goes up to 10^9, so about 36 * 10^9 steps. This is the right answer for small amounts, and worth saying out loud before rejecting it.
- Expected: meet in the middle. Split the items into two halves of at most 18. List all sums of each half (at most 2^18 = 262144) and sort both lists. Walk up one list and down the other with two pointers: for each sum of the left half, the best partner is the largest sum of the right half that still fits. With `m = n / 2`, O(m * 2^m) time and O(2^m) memory.

**Building the sums in order**
Start with `[0]`. For each item, merge the list with the same list shifted by the price. Both are sorted, so each merge is linear and no sort is needed at the end: O(2^m) in total. In Python, `sorted(a + b)` does this well, because the built-in sort finds the two sorted runs.

**Common wrong turns**
- Taking the most expensive item that fits, again and again. In the example that gives 1280, but with prices 6, 5, 5 and a voucher of 10 it gives 6 instead of 10.
- Going over all pairs of the two lists, which is 2^36 again.
- Memoizing on (item, money left): with large prices almost every state is new.
- 32-bit overflow: 18 prices of 10^9 add up to 1.8 * 10^10. Sums above `voucher` can be dropped while the lists are built, which also keeps the lists short.
- Forgetting the empty set in one of the halves.

**Hint ladder**
1. The number of items is unusually small, and the prices are large. What does that say about the intended running time?
2. How long would all subsets take for half of the items?
3. You know what you spent in the first half. What is the best you can do in the second, and how do you find it fast?

**Follow-ups**
- Return the items too. (Keep a bitmask with each sum.)
- How much does the limit grow if you have ten times the time? (Each half can take about three more items, so about six in total.)
- Up to 42 items and little memory. (With the lists of four quarters and two heaps, the sums of each half can be produced in order: O(2^(n/4)) memory, at the cost of an extra factor for the heap.)
- The smallest total that is at least some amount.
- Any number of pieces of each item. What changes, and what if all prices are at most 1000?
