**Approaches**
- Store the totals in a hash map and scan all prices for every query: right, but each query costs the number of prices on offer.
- Expected, with heaps: per venue and side a hash map `price -> total` and a heap of prices. Push a price when its total goes from zero to positive. When it falls to zero, leave it in the heap. A query first pops prices from the top whose total is zero. For all venues together, keep one heap per side with `(price, venue)` and clean it in the same way.
- With ordered maps (`std::map`, `std::set`): erase a price as soon as its total is zero. Every step is O(log n) in the worst case. Python has none built in.

**Cost of the heaps**
- Each call to `add` pushes at most one entry per heap, and each entry is popped at most once. So `n` calls cost O(n log n) in total. One query alone can be slow, if it has to clear many dead prices: the cost is amortised.

**Common wrong turns**
- Keeping only the best price: when it is used up, the next one is needed.
- Pushing on every `add`. It works, but the heap then grows with the calls and not with the changes of level.
- A price that falls to zero and comes back before the dead entry is removed is in the heap twice. That is harmless if the check is "is the total positive now", and wrong if entries are counted.
- Removing a dead entry from the venue's heap and expecting the shared heap to follow. Each heap is cleaned by itself.
- Ties. For bids the order is highest price, then lowest venue, so negate the price only and not the whole pair.
- Asking every venue for its best on each `bestOverall`: O(venues) per call. Fine for ten venues; ask about a thousand.

**Hint ladder**
1. What do you need to know when the best price is used up?
2. Which structure gives the highest price quickly? What is hard about removing from its middle?
3. Does a dead price do any harm before it reaches the top?
4. What would an entry need to hold to do the same for all venues at once?

**Follow-ups**
- The best bid of one venue is higher than the best ask of another. What does it mean? (The market is crossed: on paper one can buy at the second and sell at the first. In practice fees, delays and stale quotes may explain it, and it usually lasts only briefly. If the two prices are equal, the market is locked.)
- Also return the total quantity at the best price over all venues. (Keep a second map `price -> total` per side for all venues, or pop the venues that share the price and push them back.)
- Single orders with an id that can be cancelled. (A map from id to venue, side, price and quantity; a cancel is an `add` with the negative quantity.)
- Queries far outnumber changes. (Clean up inside `add`, so that a query only reads the top.)
- Prices lie in a small known range. (An array of totals per price and a pointer to the best one.)
