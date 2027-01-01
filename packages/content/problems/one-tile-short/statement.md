A tile game has 36 tiles: the numbers `1` to `9`, **four** tiles of each. A full hand is 14 tiles, and it **wins** if all of them can be divided into

- one **pair**: two equal tiles, and
- four **groups** of three, where a group is either three equal tiles or three consecutive numbers such as `4 5 6`. Numbers do not wrap around: `8 9 1` is not a group.

Each tile belongs to exactly one of the five parts.

You hold 13 tiles, given in `hand` in any order, and draw one more. Return every number that gives you a winning hand, in **ascending order**. A number of which you already hold all four tiles cannot be drawn. If no draw wins, return an empty array.

**Example**

```
hand   = [6, 2, 5, 1, 3, 4, 7, 1, 2, 5, 3, 6, 4]
answer = [1, 4, 7]
```

- Drawing a 1: `1 2 3`, `2 3 4`, `4 5 6`, `5 6 7` and the pair `1 1`.
- Drawing a 4: `1 2 3`, `1 2 3`, `4 5 6`, `5 6 7` and the pair `4 4`.
- Drawing a 7: `1 2 3`, `1 2 3`, `4 5 6`, `4 5 6` and the pair `7 7`.

**Constraints**

- `hand.length == 13`
- `1 <= hand[i] <= 9`, and no number occurs more than four times
