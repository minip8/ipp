You are a blackbird, and a hedgehog is after the same worms. `garden` is a grid with one string per row: `.` is grass, `#` a hedge that nobody can enter, `B` you, `H` the hedgehog and `w` a worm.

You take turns, and **you go first**. In a turn, an animal steps to a square directly next to its own: `D` down, `L` left, `R` right or `U` up. Nobody may leave the garden or skip a turn. An animal that steps onto a worm eats it. Both animals may be on the same square. The game is over as soon as the **last worm is eaten**, whoever eats it.

The hedgehog always does the same:

1. It picks the worm that is the fewest steps away, going around the hedges. If several are equally near, it picks the one in the highest row, and in that row the one furthest to the left.
2. It takes a step that brings it one step nearer to that worm. If several steps do, it takes the first of them in the order `D`, `L`, `R`, `U`.

It picks anew in every turn.

Return your steps as a string, such that the game ends and you have eaten **more worms than the hedgehog**. Return the shortest such string, and if there are several, the first in alphabetical order. Return `""` if you cannot win.

**Example**

```
garden = [".w..w",
          "B.H..",
          "...#."]
answer = "RURRR"
```

Squares are written as (row, column), counted from 0.

| your step | you are on | hedgehog's worm | the hedgehog goes to |
|---|---|---|---|
| `R` | (1, 1) | (0, 1) | (1, 1) |
| `U` | (0, 1), first worm | (0, 4) | (1, 2) |
| `R` | (0, 2) | (0, 4) | (1, 3) |
| `R` | (0, 3) | (0, 4) | (1, 4) |
| `R` | (0, 4), second worm | | |

**Constraints**

- The garden has 1 to 15 rows and 1 to 15 columns, all rows equally long.
- There is exactly one `B` and one `H`, and there are 1 to 6 worms.
- Every square that is not a hedge can be reached from every other one.
