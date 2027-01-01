Two players, `0` and `1`, each draw ships on their own sheet of squared paper and then take turns to fire at the other sheet. Write the referee.

`PaperFleets(size)` starts a game on two empty sheets of `size` by `size` squares. Rows and columns count from 0.

`place(player, row, col, length, down)` draws a ship of `length` squares on the sheet of `player`. It starts at `(row, col)` and runs downwards if `down` is `true`, otherwise to the right. The ship is **refused** if

- any of its squares is off the sheet,
- any of its squares already belongs to a ship of the same player, or
- a shot has already been accepted in this game.

A refused ship changes nothing, and `place` returns `false`. Otherwise it returns `true`. Ships may touch. Each player's ships are numbered `0, 1, 2, ...` in the order in which they were drawn; refused ships get no number.

`fire(row, col)` is a shot by the player whose turn it is, at the **other** player's sheet. Player 0 fires first. Use the first line that applies:

| answer | when |
|---|---|
| `"over"` | the game has already been won |
| `"wait"` | at least one player has no ship yet |
| `"off"` | the square is off the sheet |
| `"miss"` | there is no ship on the square, even if it was fired at before |
| `"again"` | the square belongs to a ship and was hit before |
| `"sunk k"` | this was the last square of ship `k` that had not been hit |
| `"hit k"` | any other first hit on ship `k` |

After `"over"`, `"wait"` and `"off"` nothing has changed and it is still the same player's turn. Every other shot is **accepted**, and the turn passes to the other player, also after a hit.

`winner()` returns the number of the player who has sunk every ship of the other, or `-1` if nobody has yet.

**Example**

```
PaperFleets(4)
place(0, 0, 0, 2, false)  -> true      squares (0,0) and (0,1)
place(1, 1, 2, 3, true)   -> true      squares (1,2), (2,2) and (3,2)
place(1, 3, 1, 2, false)  -> false     (3,2) is taken
fire(1, 2)                -> "hit 0"   by player 0
fire(0, 1)                -> "hit 0"   by player 1
fire(1, 2)                -> "again"   by player 0
fire(0, 0)                -> "sunk 0"  by player 1
winner()                  -> 1
fire(2, 2)                -> "over"
```

**Constraints**

- `1 <= size <= 100`, `1 <= length <= 100`
- `player` is `0` or `1`; `row` and `col` are between `-1000` and `1000`
- At most `10^4` calls
