A boat sails from one harbour to another and wants to stay as far as possible from a radar. `sea[r][c]` is one of

- `.` water
- `#` land, which the boat cannot enter
- `A` the start, `B` the destination and `R` the radar, exactly one of each

The boat moves up, down, left or right, one cell per step. It may enter the radar's cell.

The distance between a cell `(r, c)` and the radar at `(y, x)` is `|r - y| + |c - x|`, whatever lies between them. The **safety** of a route is the smallest distance to the radar over all its cells, `A` and `B` included.

Among all routes from `A` to `B`, take those with the largest safety, and among these the ones with the fewest steps. Return `[safety, steps]`, or `[-1, -1]` if there is no route.

**Example**

```
sea = ["A.R.B",
       ".....",
       ".#...",
       "....."]
answer = [2, 10]
```

`A` is at distance 2 from the radar, so no route has a safety above 2. The top row leads through the radar itself, and row 1 passes it at distance 1. The land in column 1 blocks row 2, so the boat has to go down to row 3: down three, right four, up three. That is ten steps, and no route with safety 2 is shorter.

**Constraints**

- `1 <= rows, cols <= 150`
- The rows have equal length.
