Two players take turns dropping discs into the columns of an upright board. A disc falls until it lies on the floor or on the disc below it. The first player with at least `n` of their own discs next to each other in one line wins. Lines are horizontal, vertical and diagonal, in both diagonal directions.

- `DiscGame(width, height, n)` sets up an empty board. Player 1 moves first.
  - With `width > 0` the columns are `0` to `width - 1`. With `width = 0` the board has **no sides**: every whole number is a column, negative ones too.
  - With `height > 0` a column holds at most `height` discs. With `height = 0` the board has **no top**.
- `drop(column)` is a move of the player whose turn it is. It returns one of:
  - `"illegal"`: the board has no such column, the column is full, or the game is over. Nothing changes, and it stays the same player's turn.
  - `"win"`: the disc completes a line for the player who dropped it. The game is over.
  - `"draw"`: the disc fills the last free cell of the board and completes no line. The game is over.
  - `"ok"`: the disc is dropped and the other player is next.

A draw is called only when the board is full, so it cannot happen on a board without sides or without a top. `n` can be larger than the board.

**Example**

```
DiscGame(0, 2, 3)     no sides, two discs to a column
drop(-1)  -> "ok"         player 1
drop(-1)  -> "ok"         player 2, on top of it
drop(-1)  -> "illegal"    the column is full
drop(1)   -> "ok"         player 1
drop(7)   -> "ok"         player 2
drop(0)   -> "win"        player 1 has columns -1, 0 and 1 on the floor
drop(3)   -> "illegal"    the game is over
```

**Constraints**

- `0 <= width, height <= 10^5`, `1 <= n <= 50`
- `-10^9 <= column <= 10^9`
- At most `10^5` calls
