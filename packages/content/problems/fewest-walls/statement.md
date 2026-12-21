`grid` is a maze of `0`s (open cells) and `1`s (walls). You start in the top-left cell and want to reach the bottom-right cell, moving up, down, left or right one cell at a time. You may break walls on your way: a broken wall becomes an open cell.

Return the smallest number of walls you must break. The start and end cells are always open.

**Example**

```
grid = [[0, 1, 1],
        [1, 1, 0],
        [1, 1, 0]]   ->   2
```

Breaking the walls at `(0, 1)` and `(0, 2)` opens the top row, and the right column is already open. No route needs fewer than two.

**Constraints**

- `1 <= rows, cols`, `rows · cols <= 10^5`
- `grid[r][c]` is `0` or `1`; `grid[0][0] = grid[rows-1][cols-1] = 0`
