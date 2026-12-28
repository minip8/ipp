Players 1 and 2 take turns on a board with endlessly many columns, one for every whole number, including the negative ones. The board starts empty and player 1 moves first.

In move `i` a player pushes a piece of their own into column `moves[i]` **from below**. The piece takes row 0 of that column, and every piece already in the column rises by one row. Other columns do not move.

A player has a **line** when `k` of their pieces are next to each other in one row (in neighbouring columns) or in one column. Diagonals do not count. One move can shift many pieces, so it can complete a line for either player, or for both at once.

Find the first move after which at least one player has a line. Return its number, counting from 1, followed by the players who have a line, in increasing order: `[move, 1]`, `[move, 2]` or `[move, 1, 2]`. If no move does this, return an empty list.

**Example**

```
k = 3
moves = [0, 1, 1, 2, 2, 7]
answer = [5, 1]
```

The board after moves 3, 4 and 5, with row 0 at the bottom:

```
row 1    .  2  .        .  2  .        .  2  2
row 0    1  1  .        1  1  2        1  1  1
column   0  1  2        0  1  2        0  1  2
```

**Constraints**

- `2 <= k <= 10`
- `0 <= moves.length <= 1000`
- `-10^9 <= moves[i] <= 10^9`
