A dealer trades one kind of silver coin and looks only at whether its price went up or down. `prices[i]` is the price on day `i`. The **move** of day `i`, for `i >= 1`, is `1` if the price is higher than the day before, `-1` if it is lower and `0` if it is the same.

The dealer has two patterns, `buy` and `sell`, each a list of `1` and `-1`. A pattern of length `k` **matches** on day `i` if the moves of the last `k` days, ending with day `i`, are exactly the pattern, oldest first. On a day with fewer than `k` moves so far it does not match, and a move of `0` matches neither `1` nor `-1`.

The dealer starts with no coins. Each day, in this order:

1. If `sell` matches and the dealer holds at least one coin, one coin is sold.
2. If `buy` matches, one coin is bought.

Return a list with the number of coins held at the end of each day.

**Example**

```
prices = [4, 5, 6, 5, 6, 7, 7, 8]
buy    = [1, 1]
sell   = [1, -1]
answer = [0, 0, 1, 0, 0, 1, 1, 1]
```

The moves from day 1 on are `1, 1, -1, 1, 1, 0, 1`. `buy` matches on days 2 and 5, `sell` on day 3. On day 7 the last two moves are `0, 1`, so nothing matches.

**Constraints**

- `1 <= prices.length <= 2 * 10^5`, `1 <= prices[i] <= 10^9`
- `1 <= buy.length, sell.length <= 2 * 10^5`
