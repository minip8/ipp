**Approaches**
- Brute force: for each of the n - k + 1 blocks, scan what remains: O(n·(n - k)). Too slow at n = 10^5 with small k.
- Expected: precompute prefix minimum and maximum (`preMin[i]`, `preMax[i]` over `nums[0..i)`) and suffix minimum and maximum (`sufMin[j]`, `sufMax[j]` over `nums[j..n)`). Removing `nums[i..i+k)` leaves a prefix of length i and a suffix from i + k, so the range is `max(preMax[i], sufMax[i+k]) - min(preMin[i], sufMin[i+k])`, with empty sides ignored. O(n) time and space.
- A sliding-window alternative with a multiset or two monotonic deques over the *kept* elements also works in O(n log n) or O(n), but is more code for no gain.

**Common wrong turns**
- Mishandling the empty prefix (block at the start) or empty suffix (block at the end): use sentinels (+inf / -inf) and make sure at least one side is non-empty (k < n guarantees that).
- Off-by-one between "suffix from i + k" and "suffix from i + k - 1".
- Trying only the block around the global max or min: removing the maximum is not always best (the block has a fixed length and may have to take other elements with it).

**Hint ladder**
1. After removing `nums[i..i+k)`, what two pieces are left?
2. What do you need to know about each piece to get the range of their union?
3. Can you have the min and max of every prefix and every suffix ready before you try each block?

**Follow-ups**
- What if you may remove a block of *any* length up to k?
- What if you remove two blocks?
- O(1) extra space? (One side can be computed on the fly while sweeping; the other still needs storing.)
