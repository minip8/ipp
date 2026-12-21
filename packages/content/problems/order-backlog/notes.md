**Approaches**
- Expected: two heaps of `(price, amount)` batches: a min-heap of sells and a max-heap of buys (negate prices for a max-heap in Python, or use a comparator). For an incoming buy, while it has amount left and the cheapest sell's price is ≤ its price, trade `min(amounts)`, shrinking or removing the sell batch; push any remainder onto the buy heap. Symmetric for sells. Each batch is pushed once and fully removed at most once, and each arrival partially consumes at most one batch, so O(n log n).
- Sum the remaining amounts at the end, taking the modulus (or accumulate in 64-bit and reduce once: up to 10^5 · 10^9 = 10^14).

**Common wrong turns**
- Expanding batches into individual orders (10^9 per batch).
- Matching against the wrong end of the book (the most expensive sell, the cheapest buy).
- Taking the modulus of amounts during matching (amounts must stay exact while trading; only the final sum is reduced).
- Forgetting that a trade only happens if the price condition holds, including equal prices.

**Hint ladder**
1. When a buy arrives, which single sell order would it want to trade with first?
2. You keep needing "the cheapest sell" and "the most expensive buy" as orders come and go. What structure gives those quickly?
3. Store batches, not individual orders: how much trades when a batch meets the best opposing batch?

**Follow-ups**
- Price-time priority with order ids and cancels (an ordered map of price levels, each a FIFO, plus an id index: see "Limit Order Book").
- Report each trade's price (the resting order's price) and the volume-weighted average price.
- Market orders (no price limit) and what happens when the book runs dry.
