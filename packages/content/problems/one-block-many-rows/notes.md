**What this is testing**
How `a[i][j]` works with a pointer to pointers, and the layout of memory by hand: padding, alignment, overflow.

**Approaches**
- Expected: `offset = rows * sizeof(Cell*)`, rounded up to a multiple of 16. Ask for `offset + rows * cols * sizeof(Cell)`. Let `cells` be the address at `offset`, set `grid[i] = cells + i * cols`, and clear the cells.
- It is simpler to add 16 bytes always and round the address. Also within the limit.
- With checks by division, before multiplying: `cols > (SIZE_MAX - offset) / sizeof(Cell) / rows`. `__builtin_mul_overflow` is fine too.

**How it is built up in an interview**
1. One allocation per row. Ask how to free it, and what to do if the allocation for row 50 fails (free rows 0 to 49 and the table).
2. Two blocks: the table and the cells.
3. One block, and a caller who can free it with one call.

**Common wrong turns**
- No padding after the row pointers. With an odd number of rows the cells start at 8 modulo 16. Plain code may seem to work; a vector instruction for aligned data then stops the program.
- `grid[i] = cells + i * rows`, which goes unnoticed with a square grid.
- `cells + i * cols * sizeof(Cell)` on a `Cell*`: the size is applied twice.
- Overflow only checked for `rows * cols`, not after multiplying by 16. `2 * (2^59 + 1) * 16` is 32 modulo `2^64`.
- Clearing nothing, or only the first `rows * cols` bytes.
- Writing through the result of `baseAlloc` before testing it.

**Hint ladder**
1. What type has `grid[i]`, and where is it stored?
2. Draw the block for 3 rows and 2 columns. At which byte does the first cell start?
3. Is that byte a multiple of 16 for every number of rows?
4. Which of your multiplications can wrap around?

**Follow-ups**
- Why is one block friendlier to the cache than one per row? When is it worse? (A very large block may not be found in a fragmented heap; rows cannot be swapped into other grids or have different lengths.)
- Without the row pointers: `cells[i * cols + j]`. What does it save? (A load for each access, and the table.) How would you hide the formula in C++?
- Go over the grid by columns instead of by rows. What happens, and how does one do it in tiles?
- Cells that must start at a multiple of 64, with the same `baseAlloc`. Does one call of `baseFree(grid)` still work?
- Three dimensions.
