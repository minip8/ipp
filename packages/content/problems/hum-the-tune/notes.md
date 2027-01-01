**Approaches**
- Compare `hum` at every index: O(n * m). Random music fails fast, but a piece that stays on one note does not: about 2.5 * 10^9 comparisons for `n = 10^5` and `m = n / 2`.
- Expected: write down the steps of the piece as a sequence of `n - 1` numbers from {1, 0, -1}. The task is now to count occurrences of one sequence in another, overlaps included, which KMP does in O(n + m).
- The Z function of `hum`, a separator and the steps works just as well: count the positions in the steps whose Z value is at least `m`.
- A rolling hash is also O(n + m). Use a large modulus and a random base, and say that equal hashes are checked or that a collision is accepted.

**Why KMP works**
`fall[j]` is the length of the longest proper prefix of `hum[0..j]` that is also its suffix. When the next step does not fit after `k` matched steps, the longest shorter match that can still be going on has length `fall[k - 1]`, so no step of the piece is ever read again. `k` grows by at most 1 per step and every fall shrinks it, so there are at most as many falls as steps.

**Common wrong turns**
- Starting from `k = 0` after a full match: misses overlapping places. With `hum = [1, 1]` and four rising steps the answer is 3, not 2. Go on from `fall[m - 1]`.
- Reading `hum[k]` while `k == m`, one past the end, because the fall after a full match was left out.
- Off by one: `n` notes have `n - 1` steps, and a single note has none.
- Joining the steps into text with `-1` as two characters: matches can then begin in the middle of a step, so a hummed `1` also fits inside `-1`. Use one character per step.
- Repeating a library search from one past each hit: every hit costs at least `m` to confirm, so many overlapping hits make it O(n * m) again.

**Hint ladder**
1. Do the pitches themselves matter once you know how each note compares with the next?
2. What well-known problem is left when you write those comparisons down as a sequence?
3. After `k` steps have matched and the next one does not, what do you already know about the last `k` steps of the piece?

**Follow-ups**
- The notes arrive one at a time and the answer is wanted after each. (KMP needs only the last note and `k`, plus the table for `hum`. O(1) amortised per note.)
- The singer may also hum "not lower" or "anything". (KMP breaks, because fitting the same step no longer makes two symbols equal. Use bitsets, or a convolution.)
- Many hums for the same piece. (Aho-Corasick on all hums, or a suffix array of the steps.)
- The size of each step matters as well. (Compare the differences of neighbouring notes; the same algorithm.)
