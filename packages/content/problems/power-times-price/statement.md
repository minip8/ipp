A factory knows its electrical power and the price of electricity for every second of a period. Both hardly ever change from one second to the next, so each is stored as a list of **runs** `[value, seconds]`: the value stays the same for that many seconds, and then the next run begins.

For example, `[[5, 3], [2, 1]]` stands for the values 5, 5, 5, 2.

In each second the cost is the power times the price in that second. Return the **total cost** of the period.

Both values can be zero or negative: the factory has solar panels and can feed power back, and the price drops below zero when there is too much electricity. Neighbouring runs of a list can have the same value.

**Example**

```
power  = [[5, 3], [2, 4]]
price  = [[10, 2], [-1, 3], [4, 2]]
answer = 107
```

| second | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| power | 5 | 5 | 5 | 2 | 2 | 2 | 2 |
| price | 10 | 10 | -1 | -1 | -1 | 4 | 4 |
| cost | 50 | 50 | -5 | -2 | -2 | 8 | 8 |

**Constraints**

- `1 <= power.length, price.length <= 10^5`
- `-1000 <= value <= 1000`, `1 <= seconds`
- Both lists cover the same number of seconds in total, at most `10^9`.
