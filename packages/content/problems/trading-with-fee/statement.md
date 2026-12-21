`prices[i]` is the price of a stock on day `i`. You may trade as often as you like, but you can hold **at most one share** at a time: you must sell before you buy again. Every completed trade (a buy followed by a sell) costs a `fee`, paid once per trade.

Return the largest total profit you can make. Doing nothing earns `0`.

**Example**

```
prices = [1, 3, 2, 8, 4, 9], fee = 2   ->   8
```

Buy at 1 and sell at 8 (profit `8 - 1 - 2 = 5`), then buy at 4 and sell at 9 (profit `9 - 4 - 2 = 3`). Selling at 3 first would pay an extra fee for little gain.

**Constraints**

- `1 <= prices.length <= 10^5`
- `1 <= prices[i] <= 10^9`
- `0 <= fee <= 10^9`
