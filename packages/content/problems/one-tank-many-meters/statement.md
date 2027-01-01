Several pipes are connected to one water tank, and every pipe has a meter with its own log. `logs[i]` is the log of pipe `i`: a list of entries `[minute, litres]`, sorted by minute. `litres` is positive if water came in and negative if it was drawn off.

Put all entries in one order:

- An earlier minute comes first.
- In the same minute, the pipe with the smaller number comes first.
- Entries of one pipe stay in the order of its log, also when they have the same minute.

The level starts at 0 and every entry changes it by its `litres`. Return the level after **each** entry, in that order. The level is measured from where it stood at the start, so it can be negative.

**Example**

```
logs   = [[[2, 50], [7, -20]], [], [[1, 10], [2, -30], [2, 5]]]
answer = [10, 60, 30, 35, 15]
```

| minute | pipe | litres | level |
|---|---|---|---|
| 1 | 2 | +10 | 10 |
| 2 | 0 | +50 | 60 |
| 2 | 2 | -30 | 30 |
| 2 | 2 | +5 | 35 |
| 7 | 0 | -20 | 15 |

**Constraints**

- `0 <= logs.length <= 10^4`, and there are at most `10^5` entries in all. A log can be empty.
- `0 <= minute <= 10^9`, and the minutes in a log never decrease.
- `-10^9 <= litres <= 10^9`
