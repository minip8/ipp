**Approaches** (`n` notes)
- Compare at every position: right, and fast on most text, but `aaaa...` needs n^2 / 2 comparisons.
- Hash all prefixes and find each echo by binary search: O(n log n). Accept it if the candidate explains collisions. Use a big modulus and a random base.
- Expected: the Z-function, O(n). Keep the stretch `[left, right)` that matches the opening and reaches furthest to the right. Inside it, position `i` sees the same notes as position `i - left`, whose echo is known. So the echo of `i` is at least `min(right - i, echo[i - left])`, and comparing goes on from there.
- Also O(n): the prefix function of KMP. Count the matches by where they end: `ends[i] = ends[border[i]] + 1` is the number of positions whose match with the opening covers everything up to the end of the first `i` notes. The answer is the sum of `ends`.

**Why it is O(n)**
Comparing starts at `right` or later whenever it can succeed, and each success moves `right` forward. So there are at most `n` successful comparisons, and at most one failed one per position.

**Common wrong turns**
- Taking `echo[i - left]` without the limit `right - i`. Nothing is known about the notes from `right` on.
- Comparing from `i` again each time instead of from the known part. The result is right, the time is quadratic.
- Forgetting position 0 in the sum, or using its match as the stretch: `[0, n)` covers everything, and `echo[i - left]` is then the value being computed.
- 32-bit overflow: 10^5 equal notes give 5,000,050,000.
- Cutting out each suffix as a new string: 5 * 10^9 characters copied.

**Hint ladder**
1. On which tunes is the simple solution slow? What does it compare again and again there?
2. Say positions 10 to 29 match the opening. What do you know about position 14 before comparing anything?
3. What if the known echo reaches past position 29? And if it ends before it?

**Follow-ups**
- Find all places where a pattern occurs in a text. (Run the same function on pattern, a separator that occurs in neither, and text; look for echoes as long as the pattern.)
- The smallest `p` so that the tune is its first `p` notes played over and over, the last time perhaps cut short. (The smallest `p` with `p + echo[p] == n`, or `n` if there is none.)
- Notes are added at the end one at a time, and the sum is wanted after each. (Use the prefix function: each new note adds its `ends` value.)
- Notes are added in front instead, and each version is compared with the finished tune. (The versions are the suffixes, so this is the same question.)
