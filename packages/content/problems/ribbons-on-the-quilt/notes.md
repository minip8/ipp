**Approaches**
- Expected: reduce `turns` to `turns % 4`. In one clockwise turn the patch that arrives at `(r, c)` comes from `(n - 1 - c, r)`. Build a new grid from the old one, copying the cell itself when `r == c` or `r + c == n - 1`. O(n^2) for each of at most three turns.
- Rotate the whole grid as usual, then write the two diagonals back from the original. Just as good, and easier to get right.
- In place: the cells move in groups of four, `(r, c)`, `(c, n - 1 - r)`, `(n - 1 - r, n - 1 - c)`, `(n - 1 - c, r)`. Visit each group once and skip the diagonals.

**Why the diagonals never get in the way**
A quarter turn takes one diagonal to the other. So a patch that starts off the diagonals always lands off the diagonals, and the moving patches fill exactly the places they leave.

**Common wrong turns**
- Turning the wrong way. Check with one patch: top row, second from the left, must go to the right-hand column, second from the top.
- Writing into the grid that is still being read.
- Doing all `turns` turns, up to 10^9 of them.
- For odd `n` the centre is on both diagonals; for `n` of 1 or 2 nothing moves at all.

**Hint ladder**
1. Follow one patch through a single turn. What are its row and column before and after?
2. Now ask the question the other way: which patch arrives at `(r, c)`?
3. What does the quilt look like after four turns?

**Follow-ups**
- Use O(1) extra memory (the groups of four above).
- Turn anticlockwise: the same as three clockwise turns.
- Each ring of the quilt has its own number of quarter turns. A turn keeps every patch in its ring, and the ring of `(r, c)` is `min(r, c, n - 1 - r, n - 1 - c)`.
