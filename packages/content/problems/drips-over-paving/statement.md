A garden path is a row of paving blocks of different heights, with a tall wall at each end. `blocks[i]` is the height of block `i`. A tap above block `tap` lets fall `drips` drips, one at a time. Each drip comes to rest before the next one falls, and raises the level of the place where it rests by 1.

The **level** of a place is the height of its block plus the drips resting there. A drip lands at `tap` and moves like this:

- It moves from a place to the one next to it only if the level there is **the same or lower**. It never climbs, and it never passes a wall.
- If, by moving only **left**, it can reach a place with a lower level than the one at `tap`, it goes left.
- Otherwise, if it can do so by moving only **right**, it goes right.
- Otherwise it rests at `tap`.

A drip that goes left or right rests at the **lowest** place it can reach in that direction. If several are equally low, it takes the one **nearest to the tap**.

Return the level of every place after all the drips.

**Example**

```
blocks = [5, 3, 4, 2, 3, 6], drips = 5, tap = 2
answer = [5, 4, 5, 4, 4, 6]
```

| drip | rests at | levels afterwards |
|---|---|---|
| 1 | 1 | `[5, 4, 4, 2, 3, 6]` |
| 2 | 3 | `[5, 4, 4, 3, 3, 6]` |
| 3 | 3, as low as place 4 but nearer | `[5, 4, 4, 4, 3, 6]` |
| 4 | 4, passing place 3 | `[5, 4, 4, 4, 4, 6]` |
| 5 | 2, nothing lower can be reached | `[5, 4, 5, 4, 4, 6]` |

**Constraints**

- `1 <= blocks.length <= 100`
- `0 <= blocks[i] <= 10^9`
- `0 <= drips <= 2000`
- `0 <= tap < blocks.length`
