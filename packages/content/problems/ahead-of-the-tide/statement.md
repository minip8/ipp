At low tide you can walk across the mud flats to a gate in the sea wall. The flats are a grid, and `flats[r][c]` is one of

- `S` the cell where you stand at minute 0
- `G` the gate
- `#` a rock that nobody can climb
- `.` open mud

In each minute you walk to the cell above, below, left or right, or stay where you are. You cannot leave the grid.

The tide comes in evenly: at minute `t` every cell with `height[r][c] <= t` is under water. You may be in a cell at minute `t` only if its height is **greater than** `t`. This goes for `S` at minute 0 and for the gate at the minute you arrive as well. `height` has a number for the rocks too, but it does not matter.

Return the earliest minute at which you can be at the gate, or `-1` if you cannot get there.

**Example**

```
flats     height
S..G      5 4 2 9
.#..      5 0 3 8
....      6 6 5 7

answer = 7
```

Along the top row you would be in cell `(0, 2)` at minute 2, just when it goes under water. Down the left side, along the bottom and up the right side every cell is still dry when you get to it, and the gate is reached at minute 7.

**Constraints**

- `1 <= rows, cols`, `2 <= rows * cols <= 10^5`
- `0 <= height[r][c] <= 10^9`
- There is exactly one `S` and exactly one `G`.
