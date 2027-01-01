Before a market hall opens, every till needs some coins for change. `cash[i]` is the money in till `i`, and each till should hold at least `minimum`. Money can only be moved from one till to another.

A till with less than `minimum` is **short**. A till with more than `minimum` has **spare** money: everything above `minimum`. A till with exactly `minimum` is neither.

The manager plans the moves one at a time, always like this:

1. Take the short till with the lowest number and the till with spare money with the lowest number, as they are after all earlier moves.
2. Move as much as possible from the second to the first, but no more than the first needs to reach `minimum`, and no more than the second has to spare.

The plan ends when no till is short or no till has spare money. So if there is too little money in total, some tills stay short.

Return the moves in order, each as `[from, to, amount]`.

**Example**

```
cash    = [40, 250, 100, 130, 0]
minimum = 100
answer  = [[1, 0, 60], [1, 4, 90], [3, 4, 10]]
```

| move | tills afterwards |
|---|---|
| 60 from till 1 to till 0 | 100, 190, 100, 130, 0 |
| 90 from till 1 to till 4 | 100, 100, 100, 130, 90 |
| 10 from till 3 to till 4 | 100, 100, 100, 120, 100 |

**Constraints**

- `1 <= cash.length <= 10^4`
- `0 <= cash[i] <= 10^9`, `1 <= minimum <= 10^9`
