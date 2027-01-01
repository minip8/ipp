**Approach**
- Keep `range = hi - lo` instead of the scale. Then `v / s = 255 * v / range` and `(q - z) * s = (q - z) * range / 255`, so every rounding is of one whole number divided by another.
- One helper rounds `a / b` half to even: take the floor and the remainder, compare twice the remainder with `b`, and on a tie pick the even neighbour. O(1) per value.

The interview version uses float arrays and vectorised NumPy: `np.clip(np.rint(x / s) + z, -128, 127).astype(np.int8)`. Ask for that line too. `np.rint` also rounds half to even. The same line covers empty and 0-D arrays.

**Common wrong turns**
- Converting to int8 before clamping: 130 wraps round to -126.
- Not widening the range to include 0. Then 0 may have no code of its own, which hurts because padding and zeroed activations are exactly 0.
- Dividing by zero when a channel is empty or all zero. A constant channel such as `[5, 5]` is fine: its range is 0 to 5.
- `floor(x + 0.5)` for rounding, or C++ `round`, which takes halves away from zero.
- Floating point: with samples from 0 to 70, `7 / (70 / 255)` comes out as 25.499999999999996 and rounds to 25. The exact value is 25.5, which rounds to 26.
- 32-bit overflow in `255 * v`. In C++, `/` and `%` also round towards zero for negative numbers.

**Hint ladder**
1. Which values of `s` cannot be written exactly as a float? What could you store instead?
2. Write `v / s` as a single division of whole numbers.
3. How do you see from a quotient and a remainder that you are exactly halfway?

**Questions to ask**
- How large is the error after a round trip? At most `s / 2` for a value between `lo` and `hi`, before the final rounding to a whole reading. Outside that range the value is clamped and the error has no bound.
- Why is 0 always exact? It gets the code `z`, and `(z - z) * s = 0`.
- When does symmetric quantisation (`z = 0`, `s = max|x| / 127`) waste codes? When the data leans to one side. For values that are never negative, such as after a ReLU, about half of the codes are never used.

**Follow-ups**
- One scale for the whole tensor or one per channel? A single channel with large weights makes the scale coarse for all the others.
- One outlier stretches the range. Use a high percentile, or the range with the smallest squared error: a few values are clamped and the rest get finer steps.
- Multiply two int8 vectors. A product is at most 16,384 in size, so an int32 sum is safe for 131,071 terms. If zero points are subtracted first, factors reach 255 in size and the safe count falls to about 33,000.
- Fix the range as data streams in: a running minimum and maximum, or a moving average of them.
