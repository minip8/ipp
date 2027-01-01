**Approaches**
- Every triple, with the sets built up as masks: O(n^3).
- For every cut, count the masks of all left pieces in a hash map and look up every right piece: O(n^2). Too slow for 5 * 10^4.
- Expected: fix the cut. As the left piece grows, its set of letters only ever gains letters, so it takes at most 26 different values. The same is true for the right piece. Describe each side as at most 26 pairs (set, number of pieces with that set) and add up the products for equal sets. O(26 n).

**Getting the pairs**
- To the left of the cut, sort the letters by their last position, nearest first: `p0 > p1 > ...`. The pieces with exactly the first `t` letters are the ones that start after `p_t` and not after `p_(t-1)`, so there are `p_(t-1) - p_t` of them. For the last letter in the order, `p_t` is -1.
- When the cut moves on by one bead, only that bead's letter changes its place: it goes to the front. To the right of the cut it is the same with next positions, built in a pass from the end.
- Both sides have at most one set of each size. So no hash map is needed: compare the two sets of size 1, the two of size 2, and so on.

**Why stopping early is wrong**
If the two sets of size `t` differ, larger ones can still be equal: in `abcacb` cut in the middle, the sets of size 2 are `{b, c}` and `{a, c}`, but those of size 3 match.

**Common wrong turns**
- A sliding window: a longer piece is neither always better nor always worse, so there is nothing to slide on.
- Comparing letter counts in place of letter sets.
- Counting different pairs of pieces and not positions.
- 32-bit overflow: one colour repeated 5 * 10^4 times gives about 2 * 10^13 triples.

**Hint ladder**
1. Fix the cut. Which left pieces are possible, and which right pieces?
2. Make the left piece longer one bead at a time. How often can its set of colours change?
3. At which positions does it change, and how many pieces share one set?
4. What changes in that list when the cut moves one bead to the right?

**Follow-ups**
- Both pieces must also have the same length: now each pair of matching sets gives two ranges of lengths, and you count the lengths in both.
- Return the longest stretch with a fair cut: for each matching pair, take the longest piece on each side.
- Any characters, not just 26 letters: the lists get as long as the number of different characters. Compare sets through a hash, for example the XOR of one random 64-bit number per character.
