A marble lies on a tray divided into cells. `tray[r][c]` is `.` for an open cell and `#` for a block. At time 0 the marble is in the open cell `start = [r, c]` and the tray is flat.

`tilts[i] = [time, way]` says that at `time` the tray is set to a new position, which it keeps until the next change:

| `way` | the marble rolls |
|---|---|
| 0 | not at all, the tray is flat |
| 1 | up, to row `r - 1` |
| 2 | down, to row `r + 1` |
| 3 | left, to column `c - 1` |
| 4 | right, to column `c + 1` |

In every second, from time `t` to `t + 1`, the marble rolls **one** cell in the direction the tray has at time `t`. If that cell is a block or outside the tray, the marble stays where it is.

Return the cell `[r, c]` of the marble at time `end`.

**Example**

```
tray  = ["....",
         ".#..",
         "...."]
start = [0, 0]
tilts = [[2, 4], [4, 2], [9, 3]]
end   = 10
answer = [2, 1]
```

The marble lies still until time 2, then rolls right for two seconds to `(0, 2)`. From time 4 it rolls down, reaches `(2, 2)` at time 6 and stays at the edge. From time 9 to 10 it rolls one cell to the left.

**Constraints**

- `1 <= rows, cols <= 100`, and the rows have equal length.
- `0 <= tilts.length <= 10^4`, `0 <= time <= 10^9`, times strictly increasing
- `0 <= end <= 10^9`
