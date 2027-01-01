A choir of `n` singers stands in a row, all of different heights. `heights[i]` is the rank of the singer at position `i`: `1` is the shortest and `n` the tallest, and each rank from `1` to `n` appears once.

The photographer insists on one change: **exactly one** stretch of `k` neighbouring singers must be put in order of height, **shortest first**. Everybody outside the stretch stays where they are. You choose the stretch.

You want the row that is **largest** when read from the left: of two rows, the larger one is the one with the taller singer at the first position where they differ.

Return the largest row you can end up with.

**Example**

```
heights = [3, 6, 2, 5, 4, 1],   k = 3   ->   [3, 6, 2, 4, 5, 1]
```

| stretch | row afterwards |
|---|---|
| positions 0 to 2 | `2 3 6 5 4 1` |
| positions 1 to 3 | `3 2 5 6 4 1` |
| positions 2 to 4 | `3 6 2 4 5 1` |
| positions 3 to 5 | `3 6 2 1 4 5` |

**Constraints**

- `1 <= k <= n <= 10^5`
- `heights` contains every number from `1` to `n` exactly once
