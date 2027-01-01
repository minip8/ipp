A flea market is laid out along a one-way street. Stall `i` sells a single item for `prices[i]`. Visitors enter the street from side alleys and can only walk forward, so a visitor who enters at stall `s` can reach stalls `s, s + 1, ...` up to the last one, and none before `s`.

Visitor `j` enters at stall `starts[j]` with `budgets[j]` to spend. They may buy at any of the stalls they can reach, skipping as many as they like.

For each visitor, return the **largest number of items** they can buy without spending more than their budget. Every visitor is considered on their own, as if all items were still for sale.

**Example**

```
prices  = [2, 9, 4, 3, 8]
starts  = [0, 1, 4, 2]
budgets = [9, 10, 7, 15]
answer  = [3, 2, 0, 3]
```

- Visitor 0 reaches every stall and buys the items for 2, 4 and 3.
- Visitor 1 cannot reach stall 0. They buy the items for 4 and 3, and no three items from stall 1 on cost 10 or less.
- Visitor 2 reaches only the item for 8 and cannot pay for it.
- Visitor 3 spends exactly 15 on the items for 4, 3 and 8.

**Constraints**

- `1 <= prices.length <= 2 * 10^4`, `1 <= prices[i] <= 10^9`
- `1 <= starts.length = budgets.length <= 2 * 10^4`
- `0 <= starts[j] < prices.length`
- `0 <= budgets[j] <= 10^9`
