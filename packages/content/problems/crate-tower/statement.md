A fruit seller stacks crates in a single tower for a market display. Crate `i` weighs `weight[i]`, and it breaks if the crates above it weigh **more than** `limit[i]` in total. A load of exactly `limit[i]` is fine.

The seller may leave crates out and may stack the others in any order. Return the largest number of crates that can stand in one tower without any of them breaking.

**Example**

```
weight = [4, 2, 7, 3]
limit  = [1, 3, 3, 9]
answer = 3
```

One such tower, from top to bottom:

| crate | weight | load on it | limit |
| ----- | ------ | ---------- | ----- |
| 1     | 2      | 0          | 3     |
| 2     | 7      | 2          | 3     |
| 3     | 3      | 9          | 9     |

All four crates weigh 16 together, and each of them would break at the bottom of that tower.

**Constraints**

- `1 <= weight.length <= 10^5`, `limit.length == weight.length`
- `1 <= weight[i] <= 10^9`
- `0 <= limit[i] <= 10^9`
