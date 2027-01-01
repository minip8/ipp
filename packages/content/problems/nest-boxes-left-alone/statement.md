A forest has `boxes` nest boxes, numbered from `1` to `boxes`. A sensor in each box notices when a bird comes in, and `visits[i] = [box, time]` is one such visit.

A ranger wants to know how many boxes were left alone at different moments. For a check at time `t`, a box was **left alone** if it had no visit from time `t - span` to time `t`, **both included**. Later visits do not matter.

Return, for every time in `checks`, the number of boxes that were left alone, in the order of `checks`.

Neither `visits` nor `checks` is sorted. A box can be visited several times, even at the same time, and the same check can occur more than once.

**Example**

```
boxes  = 4
visits = [[2, 9], [1, 3], [2, 5], [4, 6]]
span   = 3
checks = [9, 6, 2]
answer = [2, 1, 4]
```

| check | from | to | visited boxes | left alone |
|---|---|---|---|---|
| 9 | 6 | 9 | 2, 4 | 1, 3 |
| 6 | 3 | 6 | 1, 2, 4 | 3 |
| 2 | -1 | 2 | none | 1, 2, 3, 4 |

**Constraints**

- `1 <= boxes <= 10^5`
- `0 <= visits.length, checks.length <= 10^5`
- `1 <= box <= boxes`
- `0 <= time, span, checks[i] <= 10^9`
