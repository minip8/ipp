A toy train stands in a small yard made of square cells. `yard[r][c]` is `.` for open ground or `#` for a wall. `train[0]` is the cell `[row, column]` of the engine, and `train[1], train[2], ...` are the cells of the cars behind it, in order. Each car stands next to the one in front of it.

In one move the engine goes one cell up, down, left or right, and every car moves to the cell that the car (or engine) in front of it has just left. All of them move **at the same moment**.

A move is allowed if the engine's new cell

- is inside the yard and not a wall, and
- is not occupied by any part of the train after the move. The cell of the last car is therefore allowed, because that car leaves it in the same move.

Return the fewest moves after which the engine stands on `goal`, or `-1` if it can never get there.

**Example**

```
yard  = ["...",
         "..."]
train = [[0, 1], [0, 0], [1, 0], [1, 1]]
goal  = [1, 1]
answer = 1
```

The last car stands on the goal and leaves as the engine moves down.

**Constraints**

- `1 <= rows, columns` and `rows * columns <= 36`
- `3 <= train.length <= 8`; the cells of the train are different and open
- `goal` is an open cell. It may be under the train, even under the engine.
