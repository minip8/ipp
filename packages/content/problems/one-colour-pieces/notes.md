**Approaches**
- Try every start and extend while the colour stays the same: O(n^2) when all lamps have one colour.
- Expected: walk once and keep the length of the current run. A lamp at place `k` of its run is the last lamp of exactly `k` one-colour pieces, so add `k`. O(n) time, O(1) memory.
- The same thing by formula: a run of length `L` holds `L(L + 1)/2` pieces. Add this up over the runs.

**Common wrong turns**
- Forgetting the last run, which no colour change closes.
- 32-bit overflow: a run of 10^5 lamps has about 5 * 10^9 pieces. In the formula, `L * (L + 1)` must be computed in 64 bits before the modulus.
- Taking the modulus of `L(L + 1)` and then halving: the remainder may be odd. Halve first.
- Counting different-looking pieces instead of positions.

**Hint ladder**
1. Can a one-colour piece cross a place where the colour changes?
2. How many one-colour pieces end at a given lamp?
3. How does that number change from one lamp to the next?

**Follow-ups**
- Only pieces of at least `m` lamps? A run of `L >= m` gives `(L - m + 1)(L - m + 2)/2`.
- Count pieces that look different only once? For each colour, the length of its longest run; add these up.
- At most `k` colours in a piece? A sliding window: for each right end, add the length of the longest valid window.
- One lamp changes colour and the count is asked again, many times? Keep the runs in an ordered map by start. A change splits or joins only the runs around that lamp.
