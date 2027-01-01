A company consists of `n` units, numbered `0` to `n - 1`. Unit `0` is the head office. Every other unit `i` reports directly to unit `parent[i]`, and `parent[0]` is `-1`. Going up from any unit leads to the head office. `staff[i]` is the number of people who work in unit `i` itself, without the units below it.

The company has to be split into two. This is done by taking one unit other than the head office and making it independent, **together with every unit below it**, directly or indirectly. Everything else stays in the old company.

Return the smallest possible difference between the numbers of people in the two companies.

A unit can have a smaller number than the unit it reports to.

**Example**

```
parent = [-1, 3, 0, 0, 3]
staff  = [4, 6, 5, 2, 1]
answer = 0
```

| independent unit | with it go | people | stay | difference |
|---|---|---|---|---|
| 1 | | 6 | 12 | 6 |
| 2 | | 5 | 13 | 8 |
| 3 | 1 and 4 | 9 | 9 | 0 |
| 4 | | 1 | 17 | 16 |

**Constraints**

- `2 <= n <= 10^5`
- `1 <= staff[i] <= 10^9`
