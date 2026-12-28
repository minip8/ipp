A wall of `n` by `n` hooks starts empty. Tiles that are red on one side and blue on the other are hung on it one at a time. `moves[i] = [colour, column, row]` hangs a tile on an empty hook with `colour` showing: `1` is red, `2` is blue.

After a tile is hung, look from it in each of the eight directions (along the row, along the column and along both diagonals). If the hooks in that direction hold one or more tiles of the **other** colour in an unbroken run, directly followed by a tile of the **same** colour as the new one, every tile of the run is turned over. A run that ends at an empty hook or at the edge of the wall stays as it is.

- All eight directions are judged by how the wall looked when the tile was hung.
- A tile that is turned over does not cause any further turning.
- The same colour may be hung several times in a row, and a tile that turns nothing over still stays on the wall.

Return `[red, blue]`, the number of tiles showing each colour after all moves.

**Example**

```
n = 4
moves = [[1, 0, 0], [2, 1, 0], [2, 2, 0], [1, 3, 0], [2, 3, 1]]
answer = [4, 1]
```

The fourth tile closes the run of two blue tiles in row 0, so both turn red. The last tile has red neighbours, but no blue tile behind them.

**Constraints**

- `1 <= n <= 100`, `0 <= moves.length <= n * n`
- `0 <= column, row < n`, and no hook is used twice
