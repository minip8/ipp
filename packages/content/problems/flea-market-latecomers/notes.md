**Approaches** (n stalls, q visitors)
- One visitor: sort the reachable prices and take the cheapest while the budget lasts. Taking the cheapest k items is the cheapest way to own k items, so greedy is right. Repeated per visitor: O(q * n log n), too slow.
- Expected, offline: answer visitors by `start` from the back of the street to the front. Going one stall forward only ever adds one price to the pool. Keep the pool in a Fenwick tree indexed by price rank, with a count and a sum in each node, and walk down the tree for the longest run of cheapest prices whose sum fits. O((n + q) log n).
- The walk down: from the highest power of two, step over a node if its sum still fits in what is left of the budget, subtract the sum and add the count. Equal prices need separate ranks (rank by price, then position); otherwise a node holds several equal items and the walk cannot take only some of them.
- Online, if visitors must be answered in order: a persistent segment tree over price ranks, one version per start. Same time per visitor, O(n log n) memory.

**Common wrong turns**
- A sliding window or prefix sums over the street: the items bought need not be next to each other.
- Sorting all prices once and then checking each one's position: correct, but O(n) per visitor.
- Two heaps or a "bought so far" set carried from one visitor to the next: budgets go up and down between visitors, so nothing carries over except the pool.
- Binary search on the count with a fresh prefix query each time: O(log^2 n). Right and usually fast enough; ask for the single walk.
- Giving equal prices the same rank without handling a partial take.
- Forgetting to put the answers back in the visitors' order.
- Sums in 32 bits: the whole pool can cost 2 * 10^13.

**Hint ladder**
1. Solve it for one visitor. Which items do they buy?
2. How do the reachable items differ between entering at stall `s` and at stall `s + 1`?
3. You may answer the visitors in any order. Which order only ever adds items?
4. You need "how many of the cheapest items fit in this budget" on a set that grows. What would each node of a tree over the sorted prices have to store?

**Follow-ups**
- Visitors leave early: each has a last stall too. (Offline by start no longer works alone; use the difference of two persistent versions, or a wavelet or merge-sort tree.)
- Prices change between visitors. (Square-root decomposition, or a tree of trees.)
- Each stall has several copies of its item. (A node stores copies and their total cost; at the last rank take `left / price`.)
