**Approaches**
- Walk along the seats subtracting ticket counts: O(n) per draw.
- Prefix sums and binary search: O(log n) per draw, but a departure changes up to n sums. This is the full answer when the guests never change.
- Expected: a Fenwick tree (or a tree of sums) over the seats. To find a ticket, walk down the tree from the largest power of two, going right while the block's sum is at most the ticket number left over. Every operation is O(log n).

**How it is built up in an interview**
1. Fixed weights, many draws: prefix sums and binary search.
2. Remove a uniformly random element: an array, moving the last element into the hole, O(1).
3. Remove an element in proportion to its weight. Ask why step 2 is no longer enough: the hole is still easy to fill, but finding the element needs sums that stay right after each change.

The seat rule exists only to give each test one right answer. In the original setting the order of the elements does not matter, and the candidate should find the move-the-last-one idea alone; here it is given, so ask why it is harmless (a draw depends only on each guest's count, not on the seat).

**Common wrong turns**
- Boundaries: with counts 3, 0, 2, ticket 3 belongs to guest 2. The winner is the first seat whose prefix sum is strictly greater than the ticket. A search for "at least" gives a guest one ticket too many or lets a guest with none win.
- Removing the last seat: the last guest is the one leaving, so nobody moves. Code that first takes the last guest off and then writes them into the hole brings them back, or writes past the end.
- Updating the tree with the new count instead of the difference.
- Adding a seat to a Fenwick tree by writing only its count: the new node also covers earlier seats.

**Hint ladder**
1. Nobody joins or leaves. What would you compute once to answer draws quickly?
2. Which of those numbers change when one guest's count changes?
3. Could you keep sums of blocks, so that a change touches only a few of them?

**Follow-ups**
- The weights are probabilities in floating point and do not add up to exactly 1. (Draw in `[0, sum)` using the sum you computed, not 1; if rounding still runs past the end, take the last element with a positive weight.)
- Fixed weights and O(1) per draw. (Alias method: O(n) to build, one column and one biased coin per draw.)
- Draw k different guests by weight. (Call `removeWinner` k times; if they must stay, put them back afterwards.)
- Without a tree: pick a uniform guest and accept with probability count / largest count. Fast when the counts are similar, slow when one is huge.
- How do you test the version that draws its own random numbers? (Pass the generator in; compare frequencies with a tolerance.)
