In a trading class, every trade is scored against a reference value that the teacher sets. Trades arrive one at a time, and a screen shows who is in the lead.

`trades[i] = [trader, quantity, price, value]` is the trade number `i`:

- `trader` is the number of the trader who made it.
- `quantity` is positive if the trader **bought** that many units and negative if the trader **sold** them.
- `price` is the price of one unit in the trade.
- `value` is the reference value of one unit at that moment.

The **edge** of a trade is what the trader gained against the reference value, over all units. Buying below the value or selling above it gives a positive edge. Buying above it or selling below it gives a negative edge.

The **score** of a trader is the sum of the edges of all their trades so far. The **leader** is the trader with the highest score among those who have made at least one trade. If several have the highest score, the one with the smallest number leads.

Return a list with the leader after each trade.

**Example**

```
trades = [[7, 10, 98, 100],
          [4, -5, 103, 100],
          [4, 5, 99, 100],
          [7, -2, 97, 101],
          [9, 3, 90, 101]]
answer = [7, 7, 4, 4, 9]
```

| trade | edge | scores | leader |
|---|---|---|---|
| 7 buys 10 at 98, value 100 | +20 | 7: 20 | 7 |
| 4 sells 5 at 103, value 100 | +15 | 7: 20, 4: 15 | 7 |
| 4 buys 5 at 99, value 100 | +5 | 7: 20, 4: 20 | 4, the smaller number |
| 7 sells 2 at 97, value 101 | -8 | 7: 12, 4: 20 | 4 |
| 9 buys 3 at 90, value 101 | +33 | 7: 12, 4: 20, 9: 33 | 9 |

**Constraints**

- `1 <= trades.length <= 10^5`
- `1 <= trader <= 10^9`
- `1 <= |quantity| <= 10^4`, `0 <= price, value <= 10^6`
