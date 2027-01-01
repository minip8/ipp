A town is a grid of characters: `B` is a bakery, `.` is open ground and `#` is a wall. Bread is carried on foot, one step at a time to the cell above, below, left or right. Nobody can walk through a wall or leave the grid. Walking through a cell with a bakery is fine.

Every order is delivered from the bakery with the **shortest walk** to the home. If that walk has `d` steps, the delivery costs `fees[d]`. Walks too long for the table cost the same as its **last** entry.

`homes[i] = [row, column]` is the position of home `i`. Return the delivery fee for each home, in the order given. The fee is `-1` if

- no bakery can reach the home,
- the position is a wall, or
- the position is outside the grid.

A home in the same cell as a bakery is zero steps away. The same position can appear more than once.

**Example**

```
town  = ["B..#.",
         "##.##",
         "....B"]
fees  = [1, 5, 8]
homes = [[0, 2], [2, 3], [2, 0], [0, 4], [0, 3], [3, 1]]
answer = [8, 5, 8, -1, -1, -1]
```

| home | why | fee |
|---|---|---|
| `[0, 2]` | 2 steps from the top bakery | 8 |
| `[2, 3]` | 1 step from the bottom bakery | 5 |
| `[2, 0]` | 4 steps from the bottom bakery, past the end of the table | 8 |
| `[0, 4]` | walls on every open side | -1 |
| `[0, 3]` | a wall | -1 |
| `[3, 1]` | outside the grid | -1 |

**Constraints**

- `1 <= rows, columns` and `rows * columns <= 10^5`, all rows equally long
- `1 <= fees.length <= 1000`, `0 <= fees[d] <= 10^6`. The fees can go down as well as up.
- `1 <= homes.length <= 10^5`, `-10^9 <= row, column <= 10^9`
- There may be no bakery at all.
