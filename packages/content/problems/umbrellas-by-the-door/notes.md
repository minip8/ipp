**Approaches**
- Write out every sequence: 2^50 of them at the longest length.
- Expected: dynamic programming over the events. `ways[c]` is the number of sequences so far that leave `c` umbrellas. The next row is `ways[c - 1] + ways[c + 1]`, with nothing coming from below 0. Add up `ways[end]` over the rows 0 to `most`. The stand never holds more than `start + most`, so it takes O(most * (start + most)).
- A closed form for each length `n` is a bonus. Without the empty-stand rule there are `C(n, b)` sequences, where `b = (n + end - start) / 2` is the number of brings. The bad ones reach -1. Mirror each of them around -1 up to its first visit there: they become exactly the sequences from `-2 - start` to `end`, of which there are `C(n, b + start + 1)`. Subtract, and skip the lengths where `n + end - start` is odd or `b` is not between 0 and `n`.

**Common wrong turns**
- Counting only sequences of exactly `most` events, or forgetting the empty one when `start == end`.
- Stopping a sequence when it first reaches `end`. It may leave and come back.
- Updating `ways` in place: both neighbours must come from the row before.
- An array with no room above `start` or `end`, so that brings are lost or read out of bounds.
- 32-bit counts. The answer can pass 10^14.

**Hint ladder**
1. After some events, what do you need to know about the past to go on?
2. How many sequences leave exactly `c` umbrellas after `n` events, given the counts after `n - 1`?
3. How do the counts for different lengths make up the answer?

**Follow-ups**
- Exactly `n` events. (Read one row in place of the sum.)
- The stand has room for `cap` umbrellas. (The same table, cut off at `cap`.)
- A guest may take or bring up to `k` at once. (Each entry is a sum over a range of the row before; prefix sums keep a row linear.)
- `most` is 10^6 and the answer is wanted modulo a large prime. (The closed form with factorials and inverse factorials computed in advance: constant work per length.)
