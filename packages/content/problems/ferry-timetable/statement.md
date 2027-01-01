There are `n` islands, numbered `0` to `n - 1`, and a printed timetable of today's ferries. `sailings[i] = [from, to, depart, arrive]` is one sailing: it leaves island `from` at minute `depart` and reaches island `to` at minute `arrive`. Ferries run in one direction only as listed, and several sailings may connect the same two islands.

A traveller is on island `source` from minute `ready` on and wants to get to island `target`. They can board a sailing if they are on its `from` island at or before its `depart` minute. Changing ferries takes no time: someone who arrives at minute 30 can board a sailing that departs at minute 30.

Return the **earliest minute** at which the traveller can be on `target`, or `-1` if the timetable does not get them there.

If `source` and `target` are the same island, the answer is `ready`.

**Example**

```
n = 4, source = 0, target = 3, ready = 10

sailings = [[0, 1, 12, 50],
            [0, 1, 20, 30],
            [1, 3, 40, 70],
            [1, 3, 55, 60],
            [0, 3,  5, 15],
            [0, 2, 15, 65]]

answer = 60
```

The traveller takes the sailing at 20 to island 1, arrives at 30, waits, and takes the one at 55, which arrives at 60. The direct sailing leaves at minute 5, before they are ready.

**Constraints**

- `1 <= n <= 10^4`, `0 <= sailings.length <= 2 * 10^4`
- `0 <= from, to, source, target < n`, `from != to`
- `0 <= depart < arrive <= 10^9`, `0 <= ready <= 10^9`
