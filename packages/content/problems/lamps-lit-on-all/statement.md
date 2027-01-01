A science museum has a wall of counters. Each one shows its number in binary with a column of lamps: a lamp is lit where the number has a 1. Pressing a counter's button adds 1 to its number.

You may press buttons **at most `presses` times in total**, spread over the counters as you like. After that you pick **exactly `k`** different counters. Your score is the number formed by the lamps that are lit on **all** `k` of them, which is the bitwise AND of their numbers.

`counters[i]` is the starting number of counter `i`. Return the highest score you can reach.

**Example**

```
counters = [9, 4, 13, 6],   k = 2,   presses = 3   ->   12
```

Press the first counter three times, so that it shows 12, and pick it together with the third.

| number | 8 | 4 | 2 | 1 |
|---|---|---|---|---|
| 12 | on | on | off | off |
| 13 | on | on | off | on |
| lit on both | on | on | off | off |

**Constraints**

- `1 <= k <= counters.length <= 2 * 10^4`
- `0 <= counters[i] <= 10^9`
- `0 <= presses <= 10^9`
