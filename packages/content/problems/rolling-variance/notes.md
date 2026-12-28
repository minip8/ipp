**Approaches**
- Go over the window on every price: O(window) per call. Say it and move on.
- Expected: a ring buffer (or queue) of the last `n` prices with their sum `S` and sum of squares `Q`. Each price adds itself and takes out the one that leaves. Then the mean is `S / n` and the variance is `(n*Q - S^2) / n^2`, all in whole numbers. With these limits `n*Q` and `S^2` are at most 10^18, which fits in 64 bits.
- For real-valued input: Welford's update of the mean and the sum of squared deviations, with a step for the leaving value. When `x` replaces `y` in a full window, `mean' = mean + (x - y)/n` and `M2' = M2 + (x - y) * (x - mean' + y - mean)`.

**How it is built up in an interview**
1. The rolling mean only.
2. The variance as well, still in O(1).
3. Now prices are floating point and the feed runs all day. What goes wrong?

**Common wrong turns**
- `Q/n - (S/n)^2` in floating point: two huge, nearly equal numbers are subtracted. Prices near 10^6 that differ by one or two lose most of their digits.
- Dividing before subtracting, or using the rounded mean in the variance.
- C++ and Java division rounds towards zero, so a negative mean comes out one too high.
- Dividing by `window` while fewer prices have arrived.
- 32-bit squares.

**Hint ladder**
1. How does the sum of the window change when it moves by one?
2. Expand the square in the definition of the variance. Which sums do you need?
3. How large do they get, and where do you divide?

**Follow-ups**
- With floating-point prices, errors add up for ever. Rebuild from the buffer every so often, subtract a base price first, or use compensated sums?
- A window of the last 10 seconds instead of the last n prices.
- An exponentially weighted mean and variance: no buffer at all.
- The rolling correlation of two feeds, or the rolling median.
