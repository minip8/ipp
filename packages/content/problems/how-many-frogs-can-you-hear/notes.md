**Approaches**
- Add each pond to every square of its block: O(ponds * n^2) in the worst case, here up to 4 * 10^8 additions. That takes many seconds in Python, but the tests are smaller and it can pass them in either language, so ask for the cost and for something better.
- Row by row: for each pond and each row it reaches, mark `+frogs` at the first column and `-frogs` after the last, then one running sum per row. O(ponds * n + n^2). A good step on the way.
- Expected: a two-dimensional difference grid. With the clipped block `r1..r2`, `c1..c2`, add `frogs` at `(r1, c1)` and `(r2+1, c2+1)` and subtract it at `(r1, c2+1)` and `(r2+1, c1)`. Prefix sums over both directions give the totals. O(ponds + n^2) time and O(n^2) memory.

**Common wrong turns**
- Forgetting the fourth corner `(r2+1, c2+1)`: everything below and to the right of the block is then too low.
- Clipping only one side, or letting `row - reach` go negative. In Python the negative index writes to the other end of the grid without an error.
- A grid of `n * n` for the marks, without the extra row and column for `r2+1` and `c2+1`.
- Making the grid larger by `reach` to avoid the clipping: the reach can be 10^9.
- Taking the reach as a distance along the grid (a diamond) or a circle. Here it is a square block.

**Hint ladder**
1. How much work is one pond with a large reach? Which squares change compared with their neighbour?
2. Solve it for a single row first: how can a whole stretch be raised with two writes?
3. What are the four places to write for a block, and with which signs?
4. In which order do you add up to get the totals back?

**Follow-ups**
- Ponds are added while people ask for single squares: a two-dimensional Fenwick tree over the difference grid, O(log^2 n) for each.
- The marsh has 10^9 rows and columns but few ponds, and only the loudest square is asked for: sweep over the rows with a segment tree over the compressed columns, which can add to a range and give the maximum.
- Ponds can dry up: add the same block with `-frogs`.
- The reach is counted in steps along the grid, so the blocks are diamonds: mark each row of each diamond, or turn the grid by 45 degrees so that they become squares.
- The ponds do not fit on one machine: each machine builds the difference grid of its own ponds, and the grids are simply added before the prefix sums.
