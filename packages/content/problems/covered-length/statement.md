Each `intervals[i] = [start, end]` with `start < end` covers the part of the number line from `start` to `end` (a segment of length `end - start`).

Return the total length of the line covered by **at least one** interval.

**Example**

```
intervals = [[1, 4], [2, 6], [8, 10], [10, 11]]   ->   8
```

`[1, 4]` and `[2, 6]` together cover `[1, 6]` (length 5), and `[8, 10]` with `[10, 11]` cover `[8, 11]` (length 3).

**Constraints**

- `1 <= intervals.length <= 10^5`
- `-10^9 <= start < end <= 10^9`
