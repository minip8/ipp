A boat hire keeps a list of its trips. `trips[i] = [out, back]` says that one boat was on the lake from time `out` until time `back`. The boat is on the lake at `out` and no longer at `back`, so a boat that comes back at 5 and one that leaves at 5 are never on the lake together.

Return all periods in which **exactly** `x` boats were on the lake, as `[from, to]` in order of time. As with the trips, `from` belongs to the period and `to` does not.

Every period must be as long as possible: it does not matter **which** boats are out, only how many. Two periods in the answer therefore never touch. If there were never exactly `x` boats out, return an empty array.

**Example**

```
trips  = [[3, 8], [1, 5], [12, 15], [5, 9]]
x      = 2
answer = [[3, 8]]
```

From 3 to 5 the first two boats are out. At time 5 one of them comes back and another leaves, so there are still two until 8. This is one period, not `[3, 5]` and `[5, 8]`.

For `x = 1` the answer would be `[[1, 3], [8, 9], [12, 15]]`.

**Constraints**

- `1 <= trips.length <= 10^5`, `1 <= x <= 10^5`
- `0 <= out < back <= 10^9`
- The trips come in no particular order, and several may be the same.
