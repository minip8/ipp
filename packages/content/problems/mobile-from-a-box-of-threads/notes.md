The work is in the order of the checks and in a strict parser; the tree itself is small.

**Approaches**
- Expected: one pass per error, in the order of the list, each over the whole input.
  1. Format: the length must be `4k - 1` with `k >= 1`, and every position has one allowed kind of character. Or a regular expression that must match the **whole** string.
  2. Duplicate: a set of pairs, or a 26 x 26 table.
  3. Too many: the number of pieces below each piece.
  4. Two tops: count the letters that occur and hang from nothing.
  5. Loop: some piece has two pieces above it, or no top exists, or not every piece can be reached from the top.
- Then build the description with a recursion from the top. It is at most 26 deep.

Why the last check is enough: when one top is left and every other piece hangs from exactly one piece, following the threads upwards from a piece either ends at the top or runs in a circle. So a piece that the top does not reach hangs from itself through others.

**Common wrong turns**
- Returning the first error met while reading. `A>B A>C A>D A>B` has a third piece on `A` before the duplicate shows up, but the answer is `duplicate`.
- Splitting at spaces and not noticing an empty string, two spaces, or a space at either end.
- Taking "no top" for `two tops`. It is a loop.
- One top and, away from it, a circle: `A>B C>D D>C`. A search from the top alone never sees `C` and `D`.
- Two pieces above one piece with a single top: `A>B A>C B>D C>D`. Looking only for circles along the threads misses it, and the description would contain `D` twice.
- Treating `A>B B>A` as a duplicate.

**Hint ladder**
1. Can you know the answer before you have read the whole input?
2. For each error, what do you have to count or remember?
3. When all counts are fine and there is one top, what can still be wrong?

**Follow-ups**
- Names with several letters and 10^5 threads. (Hash maps in place of tables, and no recursion, since the mobile may be very deep.)
- Report all errors with their place in the input, not just one.
- Read a description back and list its threads.
- Threads arrive one by one, and after each of them you say whether the threads can still become a mobile. (Union-find finds a loop as soon as it closes.)
