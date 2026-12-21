A grid of `rows × cols` **distinct** integers is hidden from you. Cell `(r, c)` is a **local minimum** if its value is smaller than each of its neighbours up, down, left and right that exist (cells off the edge of the grid don't count). Every such grid has at least one local minimum.

Implement `findLocalMinimum(rows, cols, at)`, which returns `[r, c]` for **any** local minimum. You can only read the grid through `at(r, c)`, which returns the value of cell `(r, c)` for `0 <= r < rows` and `0 <= c < cols`. With `m = max(rows, cols)`, you may call `at` at most

```
(m + 2) · (⌈log₂(m + 1)⌉ + 1)
```

times: far fewer than the `rows · cols` cells when the grid is large. Reading outside the grid is an error.

**Example**

```
grid = [[ 9,  3,  5],
        [ 2,  8,  7],
        [ 6,  1,  4]]     ->   [0, 1], [1, 0] or [2, 1]
```

`3` is below 9, 5 and 8; `2` is below 9, 8 and 6; `1` is below 8, 6 and 4. Any of the three is accepted.

**How it is tested.** The tests call a checker, `GridMinimumCheck.check(grid)`, that builds `at` over `grid`, calls your `findLocalMinimum`, and returns `"ok"` when the cell you return is a local minimum, you stayed within the budget and never read outside the grid. Otherwise it returns a message saying what went wrong.

**Constraints**

- `1 <= rows, cols <= 1000`
- `-10^9 <= grid[r][c] <= 10^9`, all distinct
