**Approaches**
- Trying subsets is exponential.
- Expected: a group's AND is non-zero exactly when some bit is set in **every** member. So for each bit b, the best group using b is all elements with bit b set. The answer is the largest such count over the 30 bits. O(30 · n) time, O(1) space.

**Common wrong turns**
- Thinking the group must be contiguous, or must be built greedily by AND-ing elements in order.
- Looping over 32 bits with a signed shift in Java/C++ on bit 31 (harmless here since values are below 2^30, but worth a mention).
- Returning 1 instead of 0 when every element is 0.

**Hint ladder**
1. When is the AND of several numbers non-zero?
2. If the AND is non-zero, some bit is set in all of them. Fix that bit.
3. For a fixed bit, which elements can join the group?

**Follow-ups**
- Return the group itself.
- Largest group whose AND is at least some value t (harder: no longer one bit at a time; greedy from the top bit).
- Largest contiguous subarray with a non-zero AND.
