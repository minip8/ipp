A network has `n` stations, numbered `0` to `n - 1`, and no links at the start. `log[i] = [time, up, a, b]` records one change to the link between stations `a` and `b`:

- `up = 1`: the link comes up. If it is already up, nothing changes.
- `up = 0`: the link goes down. If it is already down, nothing changes.

A link works in both directions, and `[time, 1, a, b]` and `[time, 1, b, a]` mean the same. The same link can come up and go down many times. All times are different, but the log is **not sorted**.

The network is **fully linked** when every station can reach every other one over links that are up, through other stations if needed.

Return the earliest time at which the network is fully linked, or `-1` if it never is.

**Example**

```
n   = 3
log = [[8, 1, 0, 1], [1, 1, 0, 1], [5, 1, 2, 1], [3, 0, 1, 0]]
answer = 8
```

In order of time: link 0-1 comes up at 1 and goes down at 3. Link 1-2 comes up at 5, when station 0 is on its own. At 8 link 0-1 is back, and all three stations are linked.

**Constraints**

- `2 <= n <= 200`
- `0 <= log.length <= 2000`
- `0 <= time <= 10^9`, `up` is `0` or `1`, `a != b`
