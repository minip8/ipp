In the interview, let the candidate find out that rounding and negative readings need a rule. Here both are fixed: round down.

**Approaches**
- Add everything in a 64-bit integer and divide: right, but it breaks the rules.
- Expected: divide each reading by `n` first and keep what is left over. Write `x = step * n + rest` with `0 <= rest < n`. Add up the steps in `q` and the rests in `r`; whenever `r` reaches `n`, take `n` off and count one more in `q`. O(n) time, O(1) space.

**Why it is exact and never overflows**
After every reading, `sum so far = q * n + r` with `0 <= r < n`, so `q` is exactly `floor(sum so far / n)` and at the end it is the answer. At most `n` readings have been added, so `q` always lies between `-2^31` and `2^31 - 1`. `r` stays below `2n` even before the carry.

**A trap in the carry**
Add the carry to `step` **before** adding `step` to `q`. For three readings of `-2^31`, each step is -715827883 with rest 1. Adding all three steps first gives `-2^31 - 1`, out of range, and the last carry comes too late.

**Common wrong turns**
- Adding up `x / n` and dropping the remainders: wrong by up to almost `n`.
- A running average `avg += (x - avg) / k` in whole numbers: it rounds at every step, and `x - avg` can overflow.
- Averaging in pairs: `(a + b) / 2` and then with `c` does not give each reading the same weight.
- Forgetting that `/` and `%` in C++ round towards zero: `-9 / 4` is -2 with remainder -1. Python's `//` and `%` round down.
- In C++, `x / heights.size()`: a negative `x` is converted to a huge unsigned number first.

Keeping the C++ remainders with their sign also works: carry when `r >= n` or `r <= -n`, and subtract 1 from `q` at the end if `r` is negative.

**Hint ladder**
1. The sum does not fit, but the average does. What could you do to each reading before adding it?
2. What exactly is lost when you divide each reading by `n`?
3. How large can the collected leftovers get, and when do they make up a whole unit of the average?

**Follow-ups**
- Round to the nearest whole number. (Compare `r` with `n - r`, not `2 * r` with `n`, and agree on a rule for halves. Adding 1 to `q` is safe: if `q` is `2^31 - 1`, then `r` is 0.)
- `n` up to `2^31 - 1`. (`r + rest` can now overflow: test `r >= n - rest` and then subtract `n - rest` from `r`.)
- The number of readings is not known until the end. (Keep the count `k` with `q` and `r`. With one more reading the new average is `q + floor((x - q + r) / (k + 1))`, and the remainder of that division is the new `r`. Now `x - q` can need 33 bits, so handle its sign and size separately.)
- Several cores. (Each takes a part of the array but divides by the full `n`. Add the pairs `(q, r)` with the same carry.)
