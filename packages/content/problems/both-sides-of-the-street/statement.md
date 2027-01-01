The houses of a long street are numbered from the town hall: positive numbers to the east, negative numbers to the west, and `0` is the town hall itself. Houses with an **even** number are on the north side and houses with an **odd** number are on the south side.

`houses[i]` is the house number on letter `i` in the postbag. Several letters can go to the same house. The postman walks the whole north side from west to east, comes back, and then walks the whole south side from west to east.

Rearrange `houses` into the order of delivery: first all even numbers from smallest to largest, then all odd numbers from smallest to largest. Change the array itself, and return it.

**Example**

```
houses = [7, 4, -3, 10, 4, 1, -6]
answer = [-6, 4, 4, 10, -3, 1, 7]
```

**Constraints**

- `0 <= houses.length <= 10^5`
- `-10^9 <= houses[i] <= 10^9`
