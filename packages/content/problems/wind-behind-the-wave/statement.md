A surf school has two kinds of instruments on its beaches. Buoys report big waves, and wind meters report the speed of the wind. Each kind writes its own log, with the reports of all beaches mixed together:

- `waves[i] = [time, beach]`: a big wave reached `beach` at `time`.
- `winds[j] = [time, beach, speed]`: the wind at `beach` had this `speed` at `time`.

Both logs are **sorted by time**, earliest first. Reports with the same time can be in any order.

For every wave, find the speed in the **latest** wind report from the **same beach** that is not later than the wave. A report at exactly the time of the wave counts. If a beach has several wind reports with the same time, the one that is last in the log replaces the others.

Return one speed per wave, in the order of `waves`, with `-1` for a wave that has no such report.

**Example**

```
waves  = [[5, 1], [8, 2], [9, 1], [12, 3]]
winds  = [[2, 1, 14], [7, 1, 20], [8, 2, 0], [10, 1, 31], [15, 3, 9]]
answer = [14, 0, 20, -1]
```

The wave at time 9 gets the report from time 7, because the one from time 10 came later. Beach 3 has no wind report before time 15.

**Constraints**

- `0 <= waves.length, winds.length <= 10^5`
- `0 <= time, beach, speed <= 10^9`
