Two players play noughts and crosses on a board of any size. Player 1 moves first, then they take turns. Each move marks one free cell, and the first player with at least `k` marks next to each other in one line wins. Lines are horizontal, vertical and diagonal, in both diagonal directions.

- `LineGame(rows, cols, k)` sets up an empty board. Rows and columns are counted from `0`.
- `play(player, row, col)` tries to make a move and returns one of:
  - `"illegal"`: the cell is outside the board or already marked, it is not this player's turn, or the game is over. Nothing changes, and it stays the same player's turn.
  - `"win"`: the move gives this player a line. The game is over.
  - `"draw"`: the move marks the last free cell and gives no line. The game is over.
  - `"ok"`: the move is made and the game goes on.

A draw is called only when the board is full, even if it is clear earlier that nobody can win. `k` can be larger than the board.

**Example**

```
LineGame(3, 4, 3)
play(1, 1, 1)  -> "ok"
play(1, 0, 0)  -> "illegal"    player 2 is next
play(2, 1, 1)  -> "illegal"    already marked
play(2, 0, 0)  -> "ok"
play(1, 0, 2)  -> "ok"
play(2, 3, 0)  -> "illegal"    there is no row 3
play(2, 0, 3)  -> "ok"
play(1, 2, 0)  -> "win"        (2, 0), (1, 1), (0, 2)
play(2, 2, 2)  -> "illegal"    the game is over
```

**Constraints**

- `1 <= rows, cols <= 10^5`, `1 <= k <= 100`
- `player` is `1` or `2`; `-10^9 <= row, col <= 10^9`
- At most `10^5` calls
