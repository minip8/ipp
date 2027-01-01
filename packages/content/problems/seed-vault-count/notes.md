**Approaches** (D levels, N drawers)
- Recursion: `visit(prefix)` peeks when the prefix has D numbers, otherwise tries every choice of the next level. One shared list with push and pop avoids copying. O(N) peeks; the recursion is only D deep.
- Without recursion, the odometer: start at all zeros, peek, then add one to the last number. A number that reaches its level's size goes back to 0 and carries to the one before it. A carry out of the first number means the end. All the carrying together costs O(N) when every level has at least 2 choices.
- Without recursion, decoding: count `k` from 0 to N - 1 and turn `k` into an address by `% levels[d]` and `/ levels[d]` from the last level to the first. O(N * D), and very hard to get wrong.

**Common wrong turns**
- Nested loops for a fixed number of levels.
- The odometer peeks at the all-zero address before checking for a level with 0 choices.
- Carrying only once: `[0, 2, 2]` in `[2, 3, 3]` must become `[1, 0, 0]`.
- Returning from the recursion without undoing the last push.
- A 32-bit total: it can reach 5 * 10^13.
- First collecting every address in a list: right, but N * D memory for nothing.

**Hint ladder**
1. How would you write it for exactly two levels? For three?
2. Which part of that code repeats? What does it need to know about the levels already chosen?
3. Without recursion: given one address, what is the next one? Think of a mileage counter.

**Follow-ups**
- Now without recursion, if they used it (or the other way round).
- `peek` is a slow network call: how do you split the work over several workers? (Decoding helps: give each worker a range of `k`.)
- A second function returns a whole row at once: all drawers that share every number but the last. How many calls are left? (N / levels[D - 1]; walk the same way over the first D - 1 levels.)
- Levels are ragged: the number of choices depends on the prefix. (The recursion still works if it asks for the size at each prefix; decoding by div and mod does not.)
