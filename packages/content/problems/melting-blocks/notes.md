**Approach**
- `runs`: walk along each row and then each column. Remember where the current stretch of equal blocks began; when the colour changes or the line ends, report the stretch if it is long enough and not empty. O(rows * cols).
- `melt`: collect the cells of all runs in a set or a grid of marks, and only then empty them. Next, compact each column from the bottom with a write position: every block that is left is copied to the write position, which moves up by one, and the cells above the last one written become 0. O(rows * cols).
- `settle`: repeat `melt` until it returns 0. Each round that counts melts at least `k` blocks, so there are at most `rows * cols / k` of them and the loop always ends.

Building `melt` on `runs`, and `settle` on `melt`, keeps the rule for a run in one place. Rows and columns can share one helper that is given a list of cells.

**How it is built up in an interview**
1. List the runs.
2. Melt them all at once and let the rest fall.
3. Repeat until nothing changes.

Ask for tests after each part. Good ones: a cross or an L, a run that reaches the edge, a run longer than `k`, an empty stretch on top, a wall with no runs.

**Common wrong turns**
- Emptying a run as soon as it is found. A second run through one of its blocks is then missed.
- Counting shared blocks twice, by adding up the lengths of the runs.
- Losing the run that ends at the last cell of a row or column, because runs are only reported when the colour changes.
- Treating the zeros at the top of the wall as a run of equal blocks. `settle` then never ends.
- Letting blocks fall by one row only, or looking for new runs while blocks are still falling.

**Hint ladder**
1. What do you have to know about the whole wall before you remove the first block?
2. Take one column as a list from bottom to top. What happens to it in the fall?
3. When can the last part stop, and why does it always get there?

**Follow-ups**
- A player swaps two neighbouring blocks, and the swap is only allowed if it makes a run. Check it without scanning the wall. (On a wall without runs, a new run must contain one of the two swapped cells: count equal blocks in the four directions from each.)
- Only a few columns change in each round. What has to be looked at again? (The cells that moved and the lines through them. A new run contains at least one block that moved.)
- New blocks drop in from the top. (Pass in the source of blocks, so that tests stay repeatable. The argument that `settle` ends no longer holds.)
- Blocks that touch in any shape melt once a group has `k` of them. (Flood fill in place of `runs`; the rest stays.)
