**Approaches**
- Try every letter and both sides, remembering the best word for each piece: O(n²) pieces, and building words on top. Fine for a strip of 50 letters.
- Expected: go letter by letter from the latest in the alphabet. Let `c` be the latest letter in the strip and say it occurs `m` times. The word starts with all `m` copies, and then continues with the best word of one of the gaps between them (the parts before the first and after the last copy count as gaps). So `best(strip) = c * m + max(best(gap))`.
- Every gap has lost a letter of the alphabet, so the recursion is at most 26 deep, and the gaps of one level do not overlap: O(26 · n) in total, comparisons included.

**Why all copies, and why any gap**
- To end in the gap after copy `j`, cut copies 1 to `j` from the left, keeping the right piece each time, and then copies `m` down to `j + 1` from the right, keeping the left piece. That collects every copy and leaves exactly that gap.
- A word with fewer copies at the start has an earlier letter, or nothing, at the place where this one still has `c`.

**Common wrong turns**
- Cutting the copies from left to right only: that always ends behind the last copy. In `tmtnatt` it gives `tttt` and loses `na`.
- Trying both sides at every copy: exponential. The order of the copies does not matter, only the gap in which you end.
- Choosing the gap by its length or only by its latest letter. Gaps can share that letter and even the number of copies, so the whole words have to be compared.
- An interval table over all pairs of positions: about 5 · 10^9 of them for the longest strip.
- Treating an empty gap as an error. It gives the empty word, which loses to any other.

**Hint ladder**
1. What is the first letter of the best word?
2. If that letter occurs three times, how many of them can you get? In which order do you cut them?
3. Which pieces can be left once you have cut all of them?
4. How deep can this go, and how much work is one level?

**Follow-ups**
- Return the positions that were cut. (Work with ranges instead of copied pieces, and keep the chosen gap of each range. Several orders can give the same word, so fix one: left copies first, then right.)
- The strip holds numbers from a huge range, all different. (The depth bound of 26 is gone, but the larger of the two sides is now decided by its maximum alone. A Cartesian tree built with a monotonic stack gives O(n).)
- Is the best word always in falling or equal order? (Yes: each letter is the latest of the strip it was cut from, and strips only shrink.)
