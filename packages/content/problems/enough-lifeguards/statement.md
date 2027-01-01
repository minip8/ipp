A lake may open for swimming only while at least `k` lifeguards are there. `shifts[i] = [guard, start, end]` says that lifeguard `guard` is at the lake from minute `start` until minute `end`, including the first minute and not the last.

The shifts come in no particular order. One lifeguard can have several shifts, and these may overlap: **a lifeguard counts once**, however many of their shifts cover a minute.

A swimming race needs the lake open for `d` minutes without a break. Return the earliest minute `t >= 0` such that in every minute from `t` until `t + d` at least `k` different lifeguards are there, or `-1` if there is no such minute.

They do **not** have to be the same lifeguards all the time. If one leaves at minute 25 and another arrives at minute 25, nothing is missing.

**Example**

```
shifts = [[1, 0, 40], [3, 25, 50], [2, 10, 25], [1, 30, 60]]
k = 2, d = 30
answer = 10
```

| minutes | lifeguards |
|---|---|
| 0 to 10 | 1 |
| 10 to 25 | 1, 2 |
| 25 to 50 | 1, 3 |
| 50 to 60 | 1 |

There are two lifeguards from minute 10 until minute 50, which is long enough. From 30 until 40 lifeguard 1 has two shifts at once and still counts once.

**Constraints**

- `1 <= shifts.length <= 10^5`
- `1 <= guard <= 10^9`, `0 <= start < end <= 10^9`
- `1 <= k <= 10^5`, `1 <= d <= 10^9`
