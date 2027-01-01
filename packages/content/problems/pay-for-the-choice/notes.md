**Approaches**
- A max-heap of the crates, one step per buyer: O(buyers * log crates). Right, and the better choice if there are few buyers, but there can be 10^9 of them.
- Expected: a crate with `c` pumpkins offers the prices `c, c - 1, ..., 1`, and the answer is the sum of the `buyers` highest prices over all crates. Binary search the lowest price level `L` for which at most `buyers` pumpkins cost **more** than `L`. Sell all of those with the formula for an arithmetic series, `(c + L + 1) * (c - L) / 2` per crate, and the remaining buyers pay `L` each. O(crates * log(largest crate)).
- Same speed, no search: sort the crates from full to empty and lower the fullest ones together, one plateau at a time. With `w` crates on the plateau, `q` whole levels sell `q * w` pumpkins; the last, partly sold level needs a division with remainder.

**Why taking the highest prices is allowed**
Inside a crate the prices fall, so the highest ones come first anyway. Any choice of the `buyers` highest prices can therefore be sold in an order that the crates permit.

**Common wrong turns**
- Simulating one sale at a time.
- Forgetting the remainder: several crates stand at level `L`, and only some of them sell one more.
- More buyers than pumpkins. The search must be able to reach `L = 0`, where the remaining people pay nothing.
- 32-bit overflow. The answer reaches nearly 10^15, and the number of pumpkins above a level 10^11.
- Floating-point division in the series. `(c + L + 1) * (c - L)` is always even, so whole numbers are enough.

**Hint ladder**
1. Write down all prices that one crate will ever show. What do you want from all these lists together?
2. If you knew the lowest price that anybody pays, how fast could you add up everything above it?
3. How do you find that price?

**Follow-ups**
- Return what is left in every crate, with ties going to the crate with the smaller index. (Cap all crates at `L`, then take one more from the first ones that stand at `L`, if `L > 0`.)
- Crates are refilled during the day. (With few buyers, the heap handles it directly. The offline formula no longer applies, because the order of sales and refills matters.)
- The price falls by `d` coins per sale instead of one. (Same search; per crate the prices above `L` are still an arithmetic series, but their number needs a division that rounds up, and crates can skip level `L`, so the last buyers have to be counted among the crates that really show it.)
- The same assessment also asked for the most frequent words, with ties in alphabetical order.
