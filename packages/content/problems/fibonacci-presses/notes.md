**Approaches**
- Try every distance 0, 1, 2, ... and test `x - d` and `x + d` against a set of Fibonacci numbers. Fine for these limits, but it does far more work than needed: the distance can pass 100,000.
- Expected: build Fibonacci numbers in pairs `(a, b)` until `b >= x`. Then `a <= x <= b`, and the answer is `min(x - a, b - x)`. The numbers grow by a factor of about 1.6, so this takes O(log x) steps and O(1) memory: about 30 steps for 10^6.

**Common wrong turns**
- Looking only at the next Fibonacci number, or only at the previous one.
- `x = 0`: no number lies below it, so the loop has to start at `(0, 1)` and not step past it.
- Stopping the list at the largest Fibonacci number below 10^6 (832,040). For `x = 10^6` the next one, 1,346,269, has to be considered too, even though it turns out to be farther away.
- Plain recursion for each Fibonacci number, which is exponential without memoization.

**Hint ladder**
1. Which Fibonacci numbers can be the nearest one to `x`?
2. How many Fibonacci numbers are there up to a million?
3. Can you find the two around `x` while keeping only two numbers?

**Follow-ups**
- Many queries: build the list once and binary search in it.
- `x` up to 10^18: the same loop, about 90 steps, with 64-bit integers.
- Test whether `x` is a Fibonacci number without building the list: it is exactly when `5x^2 + 4` or `5x^2 - 4` is a perfect square.
- Return the nearest number itself. What should happen on a tie, as with 17?
