Some children sneak along a corridor to the kitchen while a parent paces up and down. Positions are whole numbers. `children[i]` is where child `i` starts, and the kitchen is at position `kitchen`, to the right of all of them. The parent starts at position `parent`, facing **left**.

Time runs in seconds `0, 1, 2, ...`. In every second `t`:

1. If `t` is in `turns`, the parent turns around.
2. The parent sees every child strictly in front: those at a smaller position when facing left, at a larger one when facing right. A child at the parent's own position is not seen.
3. At the same moment, every child who is not seen moves one to the right, every child who is seen stays, and the parent moves one in the direction faced.

The corridor is long enough for the parent to go on in either direction, past the kitchen too. Nobody blocks anybody, and any number of people can share a position.

Return how many children have reached the kitchen after the seconds `0` to `seconds - 1`. A child who has reached it stays there.

**Example**

```
children = [2, 5, 9]
parent   = 6
turns    = [3]
kitchen  = 10
seconds  = 10
answer   = 2
```

| second | faces | parent | children |
|---|---|---|---|
| 0 | left | 6 to 5 | 9 to 10, the others are seen |
| 1 | left | 5 to 4 | 5 to 6, the first is seen |
| 2 | left | 4 to 3 | 6 to 7, the first is seen |
| 3 | right | 3 to 4 | 2 to 3, the second is seen |
| 4 to 6 | right | 4 to 7 | 3 to 6, the second is seen |
| 7 to 9 | right | 7 to 10 | 6 to 9 and 7 to 10 |

**Constraints**

- `1 <= children.length <= 1000`, `0 <= children[i] < kitchen <= 10^9`
- `0 <= parent <= 10^9`, `1 <= seconds <= 10^9`
- `0 <= turns.length <= 500`, `0 <= turns[i] <= 10^9`, strictly increasing
