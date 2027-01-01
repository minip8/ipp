The **mex** of a list of numbers is the smallest whole number, counting from 0, that is not in it. The mex of `[0, 3, 1]` is 2 and the mex of `[4, 2]` is 0.

Write the numbers `0, 1, ..., n-1` in some order and take the mex of every non-empty contiguous part of that row. The **variety** of the order is how many different values come up.

Return how many of the `n!` orders have variety exactly `k`, modulo `10^9 + 7`.

**Example**

```
n = 3, k = 3   ->   2
```

| order | mex values that occur | variety |
|---|---|---|
| 0 1 2 | 0, 1, 2, 3 | 4 |
| 0 2 1 | 0, 1, 3 | 3 |
| 1 0 2 | 0, 1, 2, 3 | 4 |
| 1 2 0 | 0, 1, 3 | 3 |
| 2 0 1 | 0, 1, 2, 3 | 4 |
| 2 1 0 | 0, 1, 2, 3 | 4 |

**Constraints**

- `1 <= n <= 1500`
- `1 <= k <= n + 1`
