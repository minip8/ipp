A map divides land into a grid of blocks; `cost[r][c]` is the price of block `(r, c)`. You want to buy a **square** plot of `L × L` adjacent blocks whose total price is at most `budget`.

Return the largest side length `L` you can afford, or `0` if no single block is within budget.

**Example**

```
cost = [[1, 1, 3, 2, 4, 3, 2],
        [1, 1, 3, 2, 4, 3, 2],
        [1, 1, 3, 2, 4, 3, 2]],   budget = 4   ->   2
```

The 2 × 2 square in the top-left corner costs 4. Every 3 × 3 square costs more than 4.

**Constraints**

- `1 <= rows, cols <= 300`
- `0 <= cost[r][c] <= 10^4`
- `0 <= budget <= 10^9`
