**Approaches**
- Test every number below a limit `n`: far too slow at 10^16.
- Generate the plain numbers in order (from `x` come `4x` and `4x + 1`): there are about `sqrt(n)` of them, up to 10^8. Too slow for each limit, and too much to store and search.
- Expected: the k-th plain number is `k` written in binary and read in base 4. So the answer is the number of `k >= 1` whose base-4 reading is below `n`. Walk the base-4 digits of `n` from the top and build `k` in binary. While the digits are 0 or 1, copy them. At the first digit of 2 or 3, this position and all below it become 1, and that number is itself below `n`, so it counts. If no such digit comes, `n` is plain and must not count itself. O(log n).
- Also fine: digit by digit counting (at each digit `d` of `n`, `min(d, 2)` choices times `2^rest`, stop after a digit above 1), or a binary search over `k`.

**Common wrong turns**
- Off by one at a plain `n`: the count is strict. Zero is not positive, so it does not count either.
- After a digit of 2 or 3, going on copying the lower digits of `n`.
- Shifting a 32-bit `1` by 32 or more, or finding the number of digits with floating-point logarithms.

**Asked with one number.** The usual form has a single `n` up to 10^18. Here there are many limits, so that listing the plain numbers does not pass.

**Hint ladder**
1. Write the first eight plain numbers in base 4. What do they look like?
2. Which plain number is the 100th?
3. What is the largest plain number not above 2301 in base 4?

**Follow-ups**
- Return the largest plain number that is not above `n`. (The same walk; read the digits in base 4 at the end.)
- Return the k-th plain number. Can you spread the bits without a loop over them?
- Allow another set of digits, or base `b`.
- Count the plain numbers in `[a, b]` that are divisible by 3. (Every power of 4 leaves 1, so the digit sum decides.)
