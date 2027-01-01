Visitors to an island ride a hop-on hop-off bus and scan their pass every time they get on. `scans[i] = [visitor, time, stop]` is one scan: who, when and at which stop. The scans arrive **in no particular order**.

Put one visitor's scans in order of time. Any three scans directly after one another give a **trio** of stops `(a, b, c)`. A visitor with five scans makes three trios, and a visitor with fewer than three scans makes none.

For every trio made by at least one visitor, count how many **different visitors** made it. A visitor who makes the same trio several times counts once.

Return one entry `[a, b, c, visitors]` per trio, ordered by `visitors` from high to low. Entries with equal counts are ordered by `a`, then `b`, then `c`, all ascending.

The order of the stops matters: `(1, 4, 2)` and `(2, 4, 1)` are different trios. A visitor may scan twice running at the same stop, and both scans count.

**Example**

```
scans = [[7, 30, 2], [9, 5, 1], [7, 10, 1], [9, 11, 2], [7, 40, 1],
         [9, 8, 4], [7, 20, 4], [9, 20, 4], [9, 14, 1], [9, 26, 2]]
answer = [[1, 4, 2, 2], [4, 2, 1, 2], [2, 1, 4, 1]]
```

In order of time, visitor 7 scans at stops 1, 4, 2, 1 and visitor 9 at stops 1, 4, 2, 1, 4, 2. Both make `(1, 4, 2)` and `(4, 2, 1)`. Visitor 9 makes `(1, 4, 2)` twice, which still counts once.

**Constraints**

- `1 <= scans.length <= 10^5`
- `1 <= visitor, stop <= 10^9`, `0 <= time <= 10^9`
- No visitor has two scans at the same time. Different visitors may.
