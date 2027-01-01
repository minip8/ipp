A lock keeper writes down every evening by how many centimetres the water in the canal has risen since the evening before. `change[i]` is the entry of day `i`, and it is negative if the water has fallen.

Two days `i < j` are an **echo** if these three numbers are all the same:

- `change[i]`,
- `change[j]`,
- the sum of all entries strictly between day `i` and day `j`.

If `j = i + 1` there is nothing in between, and that sum is `0`.

Return the number of echoes. Pairs may overlap, and every pair `(i, j)` counts.

**Example**

```
change = [4, 1, 3, 4, -2, 6, 4]
answer = 2
```

Days 0 and 3 are an echo, because both entries are 4 and `1 + 3 = 4`. So are days 3 and 6, because `-2 + 6 = 4`. Days 0 and 6 are not: both entries are 4, but the days in between add up to 12.

**Constraints**

- `1 <= change.length <= 10^5`
- `-10^9 <= change[i] <= 10^9`
