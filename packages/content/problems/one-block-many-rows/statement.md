An image filter works on a grid of cells and wants to write `grid[i][j]`, although the number of rows and columns is known only at run time. Each cell is used by vector instructions, so it must start at a multiple of 16:

```cpp
struct alignas(16) Cell {
    int v[4];
};
```

Write

```cpp
Cell** makeGrid(std::size_t rows, std::size_t cols);
```

It returns a pointer `grid` so that `grid[i][j]` is the cell in row `i` and column `j`. Everything lies in **one block** of memory, first the pointers to the rows and then the cells:

- `makeGrid` calls `baseAlloc` exactly once. `void* baseAlloc(std::size_t bytes)` is given. It behaves like `malloc`: it returns the address of a new block, a multiple of 16 with arbitrary contents, or `nullptr`.
- The caller frees the whole grid with one call, `baseFree(grid)`. So `grid` must be the address of the block.
- The cells lie row after row without gaps: the cell after the last one of row `i` is the first one of row `i + 1`.
- Every cell is at a multiple of 16, and all four numbers in it are 0 at the start.
- The block has at most `rows * sizeof(Cell*) + 16 + rows * cols * sizeof(Cell)` bytes.
- If `baseAlloc` returns `nullptr`, or if the number of bytes does not fit in a `std::size_t`, `makeGrid` returns `nullptr`.

Do not get memory in any other way.

**How the tests call it**

You write only `makeGrid`. The tests keep one grid and use it through these operations:

| Operation | What it does |
|---|---|
| `make(rows, cols)` | frees the old grid, if there is one, and calls `makeGrid`. Returns whether there is a new grid |
| `makeFailing(rows, cols)` | the same, but `baseAlloc` has no memory this time |
| `makeHuge(rowBits, moreRows, colBits, moreCols)` | the same with `2^rowBits + moreRows` rows and `2^colBits + moreCols` columns |
| `notZero()` | how many cells are not all 0 |
| `set(i, j, value)` | `grid[i][j].v[0] = value` |
| `get(i, j)` | `grid[i][j].v[0]` |
| `getFlat(k)` | `(grid[0] + k)->v[0]`, the cell number `k` counted row after row |
| `fillAndCount()` | writes a different number into each cell, then returns how many cells still have theirs |
| `release()` | calls `baseFree(grid)` and returns how many blocks are still in use |
| `errors()` | the broken rules that were seen, `[]` if there are none |

**Example**

```
make(3, 2)    ->  true
notZero()     ->  0
set(1, 1, 7)
get(1, 1)     ->  7
getFlat(3)    ->  7       row 1 begins at number 2
release()     ->  0
errors()      ->  []
```

**Constraints**

- `rows` and `cols` are at least 1. A grid has at most 200,000 cells and 20,000 rows, except in `makeHuge`.
- at most 1000 operations in a test
