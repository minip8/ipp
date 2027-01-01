Write the model of a falling-block game: the board and its rules, without graphics or a clock. Shapes of any form fall onto the board one at a time, and full rows disappear.

Row 0 is the top row. At most one shape is falling at any time; all other cells are empty or **settled**.

- `FallingShapes(rows, cols)` makes an empty board.
- `spawn(shape)` brings in a new shape. `shape` is a `k × k` square of `#` (part of the shape) and `.` (nothing). The top row of the square goes on row 0 and its left column on column `(cols - k) / 2`, rounded down. If a `#` would be on a settled cell, the shape does not appear and the **game is over**. Returns whether the shape appeared. If a shape is already falling, `spawn` returns `false` and changes nothing.
- `shift(dc)` moves the falling shape one column left (`dc = -1`) or right (`dc = 1`).
- `turn()` turns the falling shape a quarter turn clockwise. The whole `k × k` square turns in its place, with the shape inside it.
- `step()` moves the falling shape one row down. If it cannot move down, it **settles** where it is.
- `drop()` moves the falling shape down as far as it can go and settles it there. Returns the number of full rows that this removed.
- `screen()` returns the board from top to bottom, one string per row: `#` for a settled cell, `o` for a cell of the falling shape and `.` for an empty cell.

`shift`, `turn` and `step` return `true` if the shape moved or turned. A move or turn is possible only if afterwards every cell of the shape is on the board and on no settled cell; otherwise the shape stays as it was and the answer is `false`. Only the cells of the shape matter: the empty part of its square may stick out of the board or cover settled cells.

When a shape settles, every row without an empty cell is removed. Each remaining settled cell moves down by the number of removed rows that were below it, and no further.

Without a falling shape, `shift`, `turn` and `step` return `false`, `drop` returns `0`, and nothing changes. Once the game is over, this holds for good and `spawn` returns `false` too.

**Example**

```
FallingShapes(4, 4)
spawn(["#.", "##"])  -> true
screen()             -> [".o..", ".oo.", "....", "...."]
turn()               -> true
screen()             -> [".oo.", ".o..", "....", "...."]
shift(-1)            -> true
shift(-1)            -> false     the left edge is in the way
drop()               -> 0
screen()             -> ["....", "....", "##..", "#..."]
```

**Constraints**

- `1 <= rows, cols <= 30`, `1 <= k <= 5`, `k <= rows`, `k <= cols`
- Every shape has at least one `#`. Its cells need not touch; they always move together.
- At most `2000` calls
