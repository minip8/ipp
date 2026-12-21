**Approaches**
- Brute force: add each deposit to every account in its range: O(n · m). Hopeless with ranges of length up to 10^9.
- Difference array: `diff[first] += amount`, `diff[last + 1] -= amount`, then a running sum gives each balance; the maximum running sum is the answer. O(n + m) time and O(n) memory, which is the classic answer when n is small (the usual version of this question has n ≤ 10^7).
- Expected here (n up to 10^9): the same idea sparsely. Make 2m events `(first, +amount)` and `(last + 1, -amount)`, sort by position, and sweep, applying all events at a position before reading the running sum. O(m log m), independent of n. A map from position to delta does the same.
- The balance needs 64 bits: up to 2·10^5 deposits of 10^9 each.

**Common wrong turns**
- Allocating an array of size n = 10^9.
- Reading the running sum between two events at the same position. If one range ends at `p - 1` (its `-amount` sits at `p`) and another starts at `p`, applying the `+` first and taking the maximum after each event counts both deposits for an account that never has both. Apply every event at a position, then read.
- Using `last` instead of `last + 1` for the decrement (an account at the end of a range loses its deposit).
- 32-bit overflow of the running sum.

**Hint ladder**
1. Instead of touching every account in a range, what is the least you can record about the range?
2. A balance only changes where some range starts or ends. How many such places are there?
3. Record +amount where a range starts and -amount just after it ends; sweep those points in order.

**Follow-ups**
- Return which account (smallest number) holds the highest balance.
- Deposits arrive online and you must answer "highest balance so far" after each one (segment tree with range add / range max, possibly over compressed coordinates).
- Withdrawals (negative amounts): does the sweep still work? (Yes; the dense version too.)
