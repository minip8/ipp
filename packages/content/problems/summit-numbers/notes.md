In the reported interview the base is always 10. Start there: ask for the check, then for the number of summit numbers from 1 to 9999 without testing each one (the answer is 249). Then let the candidate generalise to any base.

**Approaches**
- Check: take the digits off with `% base` and `/ base`, then test the three rules. O(number of digits).
- Brute-force count: test every number up to `base^4 - 1`. Useful to confirm the formula for small bases.
- Expected: count by length, with `m = base - 1` usable digits.
  - One digit: `m`.
  - Two digits: `m * (m - 1)`, any two different digits.
  - Three digits: choose three different digits. The largest must be in the middle and the other two can go either way round: `2 * C(m, 3) = m * (m - 1) * (m - 2) / 3`.
  - Four digits: none. The two inner digits are neighbours, and each would have to be larger than the other. The same argument rules out every longer number.
- For base 10: 9 + 72 + 168 + 0 = 249.
- Also fine: add up over the middle digit `p`, which leaves `(p - 1) * (p - 2)` choices for the two ends. O(base).

**Common wrong turns**
- Looking for a pattern in the four-digit numbers instead of trying to write one down.
- `C(m, 3)` without the factor 2, or with the factor 6.
- Requiring one- and two-digit numbers to have a peak. They have no inner digit.
- Counting `m * m` for two digits, which allows 11, 22 and so on.
- Turning the number into a decimal string. That only works for base 10.
- 32-bit overflow: the count reaches about 2.7 * 10^15.

**Hint ladder**
1. How many are there with one digit? With two?
2. Take three different digits. In how many orders do they form a summit number?
3. Try to build one with four digits. What goes wrong in the middle?

**Follow-ups**
- Count the summit numbers up to a given limit. Only lengths 1 to 3 matter, so go digit by digit: for each position, count the ways in which the number first falls below the limit there.
- Every inner digit must be *smaller* than both neighbours. The count is the same: replacing each digit `d` by `base - d` turns one kind into the other.
- Digits may repeat, but inner digits must still be strictly larger than their neighbours. Base 10 then has 9 + 81 + 204 = 294: with middle digit `p` each end has `p - 1` choices.
- The digits only have to go up and down in turn. Now every length is possible if digits may repeat. Count with a table over (last digit, direction).
- Return the k-th summit number in increasing order.
