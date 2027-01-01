**Approaches**
- Test each of the O(n^2) stretches in O(n): O(n^3).
- Expected: every mirror tune has a centre, either a note or the gap between two notes. Grow outwards from each of the `2n - 1` centres while the two ends match, and put every stretch found into a set. That is O(n^2) steps, plus the cost of copying and hashing what is found.
- A table `same[i][j] = strip[i] == strip[j] and same[i+1][j-1]` also takes O(n^2) steps, but needs O(n^2) memory.

**Talk about the running time**

This is where the interview puts the weight, so ask for the cost of each version.
- A string has `n(n+1)/2` stretches, so trying them all is polynomial, not exponential. It becomes exponential with a recursion that drops the first or the last note and calls itself twice without remembering what it has seen.
- On `"aaaa..."` all `n(n+1)/2` stretches are mirror tunes, but only `n` of them are different.
- There are never more than `n` different ones: each new note adds at most one, the longest mirror tune that ends there. Any shorter one ending there also occurs earlier, mirrored inside the longest.
- The listed strings can still have about `n^2 / 2` letters together, so returning them as strings cannot be linear in the worst case.

**Common wrong turns**
- Only centres on a note, which misses `"pp"` and `"eppe"`.
- Listing a tune once for each place where it occurs.
- Sorting alphabetically only, which puts `"eppe"` before `"p"`.
- Stopping at the first mismatch for the whole strip instead of for this centre.

**Hint ladder**
1. `"abc"` is not a mirror tune. Can a longer stretch with the same middle, such as `"xabcx"`, be one?
2. Where can the middle of a mirror tune be?
3. How many middles are there, and how far can you grow from each?

**Follow-ups**
- Only count the places, repeats included. (Grow from each centre and add one per step: O(n^2) time, O(1) memory. Manacher's algorithm gives the reach of every centre, and so the count, in O(n).)
- A strip of 10^6 notes, and a start and length for each different tune are enough. (A palindromic tree has one node per different tune and is built in O(n) for a fixed alphabet.)
- Only the longest one. (Same centres, keep the best; Manacher in O(n).)
