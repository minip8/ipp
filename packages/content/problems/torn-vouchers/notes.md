**Approaches**
- Every pair: O(n^2) joins, too slow for 10^5 pieces.
- Count equal texts in a map. For every split of the code, add `count[left] * count[right]`, or `count * (count - 1)` if both sides are the same text. Right, but cutting out both sides of every split is O(L^2) characters for a code of length L: up to 10^10.
- Expected: turn it around and look at each piece once. If the code starts with it, add 1 to `starts[its length]`; if the code ends with it, add 1 to `ends[its length]`. The answer is the sum of `starts[k] * ends[L - k]`, minus the pieces that would be paired with themselves. O(total length of the pieces + L).

**Why lengths are enough**
The code has only one beginning of length `k`, so all pieces counted in `starts[k]` have the same text. Each of them fits each piece in `ends[L - k]`.

**Pairs with itself**
Piece `i` is paired with itself only if its text twice is the code. Then it is in `starts[L/2]` and in `ends[L/2]`, and was counted once as `(i, i)`. Subtract 1 for each such piece.

**Common wrong turns**
- Counting `(i, i)`, or dropping both orders of two equal pieces.
- Halving the result: pairs are ordered.
- Counting different texts instead of pieces.
- A single pass that looks only for an earlier partner on one side. Each piece can be the left or the right one, so both must be looked up.
- 32-bit overflow: 10^5 equal pieces give about 10^10 pairs.
- Comparing a piece that is longer than the code.

**Hint ladder**
1. If you know the left piece, what must the right one be?
2. Which pieces can be the left one at all? How many different texts of one length are among them?
3. When does a piece fit itself?

**Follow-ups**
- `i = j` is allowed: leave out the subtraction.
- Unordered pairs: two pieces now count once even if both orders give the code. That happens for equal halves, but also for `7` and `77` with the code `777`: in general when both pieces repeat the same shorter text. If the code is its shortest such text `w` repeated, every split at a multiple of the length of `w` is found twice, once from each side.
- Many codes for the same pieces: put the pieces into a trie and a second trie of reversed pieces. Walking a code through each gives the counts for all its beginnings and endings in O(L).
- Three pieces: the first and the last can be counted as before, but the middle one may fit at many places in the code, so its length alone says nothing and it has to be searched for. Keeping all three pieces different needs more care too.
