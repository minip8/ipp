A hiker walks across a map from the start to a hut. Each character of `grid` is one cell:

- `A` is the start and `B` the hut; there is exactly one of each.
- `.` is open ground and `#` is rock, which cannot be entered.
- `o` is a spring.

A step goes to a neighbouring cell up, down, left or right and uses one cup of water. The hiker leaves `A` with a full bottle and can only step while there is water in it. Every time the hiker enters a spring, they **stop** there and fill the bottle up again. Arriving at a spring or at the hut with an empty bottle is fine.

The hiker picks a route and a bottle size (a whole number of cups) that is large enough for it, with these goals in order:

1. as few **stops** at springs as possible,
2. among those, the smallest **bottle**,
3. among those, the fewest **steps**.

Return `[stops, bottle, steps]`, or `[-1, -1, -1]` if the hut cannot be reached with any bottle.

**Example**

```
grid = ["..Ao....",
        "...#....",
        "...#....",
        "...#...B",
        "...o...."]
answer = [1, 5, 10]
```

The hiker has to cross the rock at one of the two springs. By the upper one it is 1 step to the spring and 7 more to the hut, which needs a bottle of 7 cups. By the lower one it is 5 steps and 5 steps, so 5 cups are enough, although the route is longer.

**Constraints**

- `1 <= rows, columns <= 30` and all rows have the same length
- At most 50 springs
