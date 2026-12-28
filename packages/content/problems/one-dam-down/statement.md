Water spreads over a piece of land. `land[r][c]` is one of

- `S` a spring
- `F` a field
- `#` a dam
- `.` open ground

At time 0 there is water in every spring. In every minute it spreads from each wet cell to the cells above, below, left and right of it. Water passes through everything except dams, fields included.

Before time 0 you may knock down **at most one** dam cell, which turns it into open ground. You want the last field to get water as early as possible.

Return `[time, r, c]`: the time at which the last field gets water, and the dam cell to knock down.

- If several dam cells give the best time, choose the one with the smallest `r`, then the smallest `c`.
- If no dam cell makes the time earlier than leaving all of them, return `[time, -1, -1]`.
- If some field stays dry whatever you do, return `[-1, -1, -1]`.

**Example**

```
land = ["S#..F",
        ".#.#.",
        "...#F"]
answer = [6, 0, 1]
```

With all dams in place the water goes around through the bottom row. It gets to the upper field at time 8 and to the lower one at time 10. Without the dam at `(0, 1)` it takes the top row and gets there at times 4 and 6. Knocking down `(2, 3)` would bring water to the lower field at time 6 as well, but to the upper one only at time 8.

**Constraints**

- `1 <= rows, cols <= 200`, and the rows have equal length.
- There are between 1 and 6 fields and at least one spring.
