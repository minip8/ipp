A lawn is a grid of `rows` by `cols` squares. Rows and columns are numbered from 0. Each sprinkler `[r, c]` wets every square of row `r` and every square of column `c`.

A cat sits on the dry square `cat = [r, c]` and wants to run. It picks one of the four directions (up, down, left or right) and runs in a straight line, one square per step. It may not enter a wet square or leave the lawn, and it does not turn.

Return the largest number of steps the cat can take.

**Example**

```
rows = 7, cols = 8
cat        = [3, 4]
sprinklers = [[1, 7], [6, 0]]
answer     = 3
```

`C` is the cat, `S` a sprinkler, `~` a wet square and `.` a dry one:

```
~ . . . . . . ~
~ ~ ~ ~ ~ ~ ~ S
~ . . . . . . ~
~ . . . C . . ~
~ . . . . . . ~
~ . . . . . . ~
S ~ ~ ~ ~ ~ ~ ~
```

The cat can take 1 step up, 2 down, 3 left or 2 right.

**Constraints**

- `1 <= rows, cols <= 10^9`
- `0 <= sprinklers.length <= 2 * 10^5`
- All positions are on the lawn. Several sprinklers may share a row, a column or even a square.
- The cat's square is dry.
