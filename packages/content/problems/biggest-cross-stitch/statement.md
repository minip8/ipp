A piece of cloth is a grid of holes. `cloth[r][c]` is `#` if there is a stitch in row `r` and column `c`, and `.` if there is none.

A **cross** of size `s` has a stitch at its centre and `s - 1` more stitches in a line from the centre in each of the four **diagonal** directions, with no gaps. All four arms are equally long, and the whole cross lies on the cloth. A single stitch is a cross of size 1.

Other stitches around or between the arms do not matter.

Return `[row, column]` of the centre of the largest cross. If several centres have a cross of that size, take the one with the smallest row, and among those the smallest column. If the cloth has no stitches at all, return an empty list.

**Example**

```
cloth = ["#...#.",
         ".#.##.",
         "..#...",
         ".#.#.#",
         "#...#."]
answer = [2, 2]
```

The cross around row 2, column 2 has size 3: its arms end in the four corners `[0, 0]`, `[0, 4]`, `[4, 0]` and `[4, 4]`.

**Constraints**

- `1 <= cloth.length <= 300`, `1 <= cloth[r].length <= 300`
- All rows have the same length and contain only `#` and `.`.
