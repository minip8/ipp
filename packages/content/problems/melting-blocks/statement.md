In a puzzle game, a wall is built from ice blocks. `blocks[r][c]` is the colour of the block in row `r` and column `c`, a positive number. Row 0 is the top. When enough blocks of one colour are in line, they melt.

A **run** is a straight line of `k` or more neighbouring blocks of the same colour in one row or one column. It is always taken at full length: five equal blocks in a row are one run of five, not several runs of three. Diagonals do not count, and neither do empty cells.

Build `MeltingBlocks(blocks, k)`:

- `runs()` returns all runs on the wall as `[r1, c1, r2, c2]`, the first and the last cell. First come the runs in rows, from the top row down and from left to right within a row. Then come the runs in columns, from the left column to the right and from top to bottom within a column. It changes nothing.
- `melt()` plays one round. All blocks that are part of any run melt **at the same time**, then the blocks above the gaps fall straight down until every block lies on another one or on the floor. Returns the number of blocks that melted.
- `settle()` plays rounds until there are no runs left. Returns the number of rounds in which blocks melted.
- `board()` returns the wall as it is now, with `0` for an empty cell.

**Example**

```
blocks = [[2, 3, 4, 6],
          [5, 7, 3, 2],
          [1, 1, 1, 7],
          [4, 4, 1, 8],
          [6, 2, 1, 5]]
k = 3

runs()    -> [[2, 0, 2, 2], [2, 2, 4, 2]]
melt()    -> 5
board()   -> [[0, 0, 0, 6],
              [2, 3, 0, 2],
              [5, 7, 0, 7],
              [4, 4, 4, 8],
              [6, 2, 3, 5]]
settle()  -> 1
board()   -> [[0, 0, 0, 6],
              [0, 0, 0, 2],
              [2, 3, 0, 7],
              [5, 7, 0, 8],
              [6, 2, 3, 5]]
```

The two runs of colour 1 share a block, so five blocks melt and not six. The fall brings three blocks of colour 4 together, and they melt in the next round.

**Constraints**

- `1 <= rows, cols <= 50`, `2 <= k <= 50`, `1 <= blocks[r][c] <= 1000`
- At most `100` calls
