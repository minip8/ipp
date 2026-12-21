`triangle` holds the three corners `[x, y]` of a triangle, and `points` holds some query points `[x, y]`. All coordinates are integers.

Return an array whose `i`-th entry is `true` if `points[i]` lies inside the triangle **or on its boundary**, and `false` otherwise.

If the three corners do not form a real triangle (they are collinear, or two of them coincide), no point belongs to it: return `false` for every point.

**Example**

```
triangle = [[0, 0], [4, 0], [0, 4]]
points   = [[1, 1], [2, 2], [3, 3], [0, -1]]   ->   [true, true, false, false]
```

`[2, 2]` lies on the edge from `[4, 0]` to `[0, 4]`, which counts as inside.

**Constraints**

- `triangle.length == 3`, `1 <= points.length <= 10^5`
- `-10^8 <= x, y <= 10^8`
