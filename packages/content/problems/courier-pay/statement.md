A courier can carry several orders at once and is paid by the minute. `orders[i] = [accepted, arrived, collected, delivered]` gives the minutes at which the courier accepted order `i`, arrived at the shop, collected the order and delivered it.

- An order is **active** from `accepted` until `delivered`. Every active order earns `rate` cents per minute, so two active orders earn twice as much.
- While the courier **waits** in a shop, from `arrived` until `collected` of some order, only the orders being waited for earn. All other active orders earn nothing during those minutes.
- `busy` lists time ranges `[start, end]` in which every cent earned counts **double**. The ranges do not overlap.

All ranges include their first minute and not their last: from 10 until 15 is five minutes. Return the total pay in cents.

**Example**

```
orders = [[0, 5, 10, 20], [2, 12, 12, 30]]
busy   = [[25, 40]]
rate   = 10
answer = 480
```

| minutes | what earns | cents |
|---|---|---|
| 0 to 2 | order 0 | 20 |
| 2 to 5 | both orders | 60 |
| 5 to 10 | order 0, being waited for | 50 |
| 10 to 20 | both orders | 200 |
| 20 to 25 | order 1 | 50 |
| 25 to 30 | order 1, double | 100 |

**Constraints**

- `1 <= orders.length <= 10^4`, `0 <= busy.length <= 10^4`, `1 <= rate <= 100`
- `0 <= accepted <= arrived <= collected <= delivered <= 10^9`
- `0 <= start < end <= 10^9`
