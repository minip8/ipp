An `n × n` board has rows and columns numbered `0` to `n - 1`. A knight stands on square `knight = [r, c]` and wants to reach `target`. Each move takes it two squares in one direction and one square in a perpendicular direction, staying on the board.

An enemy **bishop** stands on `bishop`. It attacks every square on its two diagonals, all the way to the edges of the board (nothing blocks it), but not its own square. While the bishop is on the board, the knight must never **stop** on an attacked square. The knight may **capture** the bishop by moving onto its square; from then on no square is attacked.

Return the smallest number of moves the knight needs to reach `target`, or `-1` if it cannot.

**Example**

```
n = 5, knight = [0, 1], target = [4, 4], bishop = [2, 2]   ->   5
```

`[4, 4]` is on the bishop's diagonal, so the knight can only stop there once the bishop is gone. It captures it at once, `[0, 1] -> [2, 2]`, and then needs four more moves: `[2, 2] -> [3, 4] -> [4, 2] -> [2, 3] -> [4, 4]`.

**Constraints**

- `1 <= n <= 300`
- `knight`, `target` and `bishop` are on the board; `knight` differs from `bishop` and is not attacked. `target` may be the bishop's square.
