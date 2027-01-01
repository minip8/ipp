A board game has a row of tiles, and `tiles[i]` is the number printed on tile `i`. It may be negative.

You choose a tile to start on, walk to the right, and stop on any tile you like. You score the sum of every tile you stood on, including the first and the last. There is one rule: the tile you start on and the tile you stop on must show the **same number**. Stopping on the tile you started on is allowed, and then you score just that tile.

Return the highest score you can get. You have to stand on at least one tile.

**Example**

```
tiles  = [3, -8, 3, 6, -2, 3, 7]
answer = 10
```

Walking from tile 2 to tile 5 scores `3 + 6 - 2 + 3 = 10`. Going on to tile 6 would score 17, but that walk starts on a 3 and stops on a 7.

**Constraints**

- `1 <= tiles.length <= 10^5`
- `-10^9 <= tiles[i] <= 10^9`
