A marsh is a grid of `n` by `n` squares, with rows and columns numbered from `0`. `ponds[i] = [row, col, reach, frogs]` is a pond on square `(row, col)` with `frogs` croaking frogs. All of them are heard on every square that is at most `reach` rows **and** at most `reach` columns away from the pond, so in a block of squares with the pond in the middle. A block that sticks out over the edge of the marsh is cut off there.

Return the grid of totals: for each square, how many frogs you hear when you stand on it.

**Example**

```
n      = 4
ponds  = [[1, 1, 1, 5], [3, 2, 1, 2], [0, 3, 0, 4]]
answer = [[5, 5, 5, 4],
          [5, 5, 5, 0],
          [5, 7, 7, 2],
          [0, 2, 2, 2]]
```

- The 5 frogs of the first pond are heard in rows 0 to 2 and columns 0 to 2.
- The 2 frogs of the second pond are heard in rows 2 to 3 and columns 1 to 3. Row 4 would be outside.
- The last pond has reach 0, so its 4 frogs are heard only on the pond's own square.

**Constraints**

- `1 <= n <= 200`, `0 <= ponds.length <= 10^4`
- `0 <= row, col < n`, `0 <= reach <= 10^9`, `1 <= frogs <= 10^4`
- Several ponds can lie on the same square. They all count.
