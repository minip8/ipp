List all permutations of the numbers `1, 2, ..., n` in lexicographic order and number them from `1`. Return the `k`-th one.

**Example**

```
n = 3, k = 4   ->   [2, 3, 1]
```

The permutations in order are `[1,2,3]`, `[1,3,2]`, `[2,1,3]`, `[2,3,1]`, `[3,1,2]`, `[3,2,1]`.

**Constraints**

- `1 <= n <= 15`
- `1 <= k <= n!` (at most about `1.3 · 10^12`)
