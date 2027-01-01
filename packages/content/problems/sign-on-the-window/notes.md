In the interviews the question was yes or no: can it be done with at most `k` deletions? Here the number itself is returned, so that a test says more than true or false.

**How it is built up in an interview**
1. `k = 1`: two pointers from both ends. At the first pair that differs, one of the two letters must go: check whether the rest without the left one, or without the right one, is a palindrome. O(n) time, O(1) space.
2. Any `k`: the same choice can come up again and again, so the branches multiply. Remember the results.

**Approaches**
- Branching at every mismatch without remembering: up to 2^k branches.
- Expected: `off(l, r)` is the fewest letters to switch off in `sign[l..r]`. It is 0 if `l >= r`, `off(l + 1, r - 1)` if the two ends are equal, and otherwise `1 + min(off(l + 1, r), off(l, r - 1))`. O(n^2) time. Filled in from the last `l` to the first, one row is enough, so O(n) space.
- Better for small `k`: after `a` letters off on the left and `b` on the right, `l` and `n - 1 - r` differ by `a - b`. With at most `k` off in total that is between `-k` and `k`, so only O(n * k) pairs matter.
- The same number seen differently: `n` minus the longest palindromic subsequence, which is the longest common subsequence of the sign and its reverse. O(n^2).

**Why equal ends can stay lit**
Take a best choice for `l..r` with equal ends. If both are off, lighting both is better. If exactly one is on, it is paired with some equal letter further in, or stands alone in the middle. Use the other end as its partner instead of that letter: no more letters are off than before.

**Common wrong turns**
- Always dropping the left letter at a mismatch, or looking one letter ahead to decide. Both sides can look promising and only one may work.
- Comparing letter counts: `abab` has an even number of each letter but is no palindrome.
- Forgetting the limit at the end: return `-1` if the number is above `k`.
- Top-down recursion in Python: it can go about 1000 calls deep, so the recursion limit has to be raised, or the table filled in from the bottom.

**Hint ladder**
1. Look at the first and the last letter. What if they are equal? What if they are not?
2. Which part of the sign is left after each choice? How many different parts are there?
3. In which order can you fill in the answers so that the shorter parts are known first?

**Follow-ups**
- Also say which letters to switch off. (Keep the whole table and walk from `(0, n - 1)` inwards.)
- `n = 10^5` and `k <= 20`. (Only the O(n * k) pairs near the diagonal.)
- Letters may be added instead of switched off. (The same number: every letter that would go off gets a twin on the other side.)
- Count how many different palindromes can be left lit.
