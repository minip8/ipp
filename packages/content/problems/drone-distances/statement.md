A warehouse floor is a grid of characters: `D` is a drone, `#` is a pillar and `.` is empty. The floor is surrounded by walls.

Each drone measures its distance in four directions: the number of steps from its cell to the nearest pillar, or to the wall just outside the grid if there is no pillar in the way. Drones do not block each other's measurements. A drone right next to a pillar, or on the edge facing the wall, measures `1`.

Given `query = [left, up, down, right]`, return the positions `[row, column]` of all drones that measure exactly these four distances, sorted by row and then by column.

**Example**

```
grid  = ["D..#",
         "#.D.",
         "..#D"]
query = [2, 2, 1, 2]
answer = [[1, 2]]
```

The drone at row 1, column 2 is two steps from the pillar on its left, two from the wall above, one from the pillar below and two from the wall on its right.

**Constraints**

- `1 <= rows, columns <= 200`, all rows equally long
- `1 <= query[i] <= 201`
