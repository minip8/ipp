**Approaches**
- Lay the patch at every position and count the longest stretch each time: O(n²). Fine as a first version.
- Expected: for every slab, the length of the smooth run that ends there and of the one that starts there. A patch at `i` joins the run that ends at `i - 1`, its own `k` slabs and the run that starts at `i + k`. Take the maximum over all positions. O(n).
- In one pass: `run` is the smooth run ending at slab `i` without a patch, and `patched` the longest stretch ending at `i` with one. `patched` is the larger of `patched + 1` if slab `i` is smooth, and `k` plus the run that ends at `i - k`.

**Why stretches away from the patch need no extra case.** A smooth run of at least `k` slabs has a patch position inside it, and that position counts the whole run. A shorter run is beaten by the patch itself.

**Common wrong turns**
- Solving the well-known "flip at most `k` zeros" instead. In `10101` with `k = 2` that gives 5, but one patch of two slabs gives only 3.
- Starting patches only at cracked slabs. Near the end of the path such a patch may not fit: in `1110` with `k = 2` it has to start on a smooth slab.
- Adding only one of the two neighbouring runs.
- Reading past the ends when the patch touches the first or the last slab.

**Hint ladder**
1. Fix the position of the patch. What does the stretch that contains it consist of?
2. Which two numbers per slab would let you answer that at once?
3. Can the longest stretch be one that the patch does not touch?

**Follow-ups**
- Return the position of the patch too. (Agree on a rule for ties, such as the leftmost.)
- The patch may cover at most `k` slabs. (Same answer: covering more never hurts, and `k` slabs always fit.)
- There are `p` patches of `k` slabs each. (If `p * k >= n` the answer is `n`. Otherwise extend the one-pass version: the longest stretch ending at `i` with `j` patches comes from `j` patches at `i - 1` if slab `i` is smooth, or from `j - 1` patches at `i - k`. O(n · p).)
- You may repair any `k` slabs, not only neighbouring ones. (A sliding window with at most `k` cracked slabs.)
