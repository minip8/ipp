**Approaches**
- Brute force: every top-left corner and every size, summing each square from scratch: O(m·n·min(m,n)³). Far too slow.
- 2D prefix sums: `P[r][c]` = sum of the rectangle above and left of (r, c). Any square's sum is then O(1): `P[r+L][c+L] - P[r][c+L] - P[r+L][c] + P[r][c]`.
- Expected: binary search on L (if some L × L square fits, some (L-1) × (L-1) square does too, since costs are non-negative): O(m·n·log(min(m,n))).
- Also O(m·n): sweep the bottom-right corner and try only `best + 1` at each position (the answer can grow by at most one per step); a nice optimisation to discuss.

**Common wrong turns**
- Prefix sums off by one (use an (m+1) × (n+1) table with a zero row and column).
- Binary search on an answer that is not monotone: it is monotone here only because costs are non-negative; ask the candidate to say why.
- Recomputing every square's sum from scratch inside the binary search.
- Returning the cost or the corner instead of the side length.

**Hint ladder**
1. How would you get the sum of any rectangle quickly after some preprocessing?
2. If a square of side L is affordable somewhere, what about side L - 1?
3. Combine the two: for a candidate L, checking every position is O(m·n). How many candidates do you need to try?

**Follow-ups**
- Rectangles instead of squares (O(m²·n) with 1D two pointers per row pair).
- Negative costs (monotonicity breaks: back to checking every size).
- Count all affordable squares.
