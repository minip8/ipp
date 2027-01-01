A night guard has to get from the office to the exit of a building. `plan` is the floor plan, one string per row:

- `.` floor, `#` wall
- `S` the office, where the guard starts, and `X` the exit; exactly one of each
- `<`, `>`, `^`, `v` a **turnstile**, which turns only to the left, right, up or down
- a letter from `a` to `f`: a **keycard** lying on the floor
- a letter from `A` to `F`: a **door** that opens with the keycard of the same letter

One step moves the guard to a cell directly above, below, left or right.

- Walls cannot be entered, and the guard cannot leave the plan.
- A turnstile can only be **entered** by a step in its direction, and can only be **left** by a step in its direction.
- Stepping on a keycard picks it up. The guard keeps it and can open any number of doors with it.
- A door cell can only be entered with its keycard. Some doors may have no keycard, and there may be several keycards or doors with the same letter.

The guard may visit cells more than once and does not need to collect every keycard. Return the fewest steps from `S` to `X`, or `-1` if the guard cannot get there.

**Example**

```
plan = ["S.>.a",
        "###v#",
        "X.A.."]
answer = 10
```

The guard takes 4 steps to the keycard, passing the turnstile `>`. Then it is 1 step back, 2 steps down through the turnstile `v`, and 3 steps to the left, through door `A` to the exit.

**Constraints**

- `1 <= plan.length, plan[r].length <= 30`, all rows have the same length, and the plan has at least two cells
