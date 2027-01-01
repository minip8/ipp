Penguins play on a lane of ice, one square wide. `lane` shows it from left to right: `P` is a square with a penguin and `.` is an empty square.

One **slide** works like this: choose a penguin whose right neighbour square is empty. It slides to the right and cannot stop by itself. It comes to rest on the last square of the lane, or directly behind the next penguin in its way.

For a slide over `d` squares the crowd claps `d + 1` times.

The game goes on until no penguin can slide any more, so that all of them stand together at the right end. You choose who slides in every turn. Return the **greatest** total number of claps.

**Example**

```
lane   = "P.P.."
answer = 8
```

| lane before | who slides | squares | claps |
|---|---|---|---|
| `P.P..` | the left penguin | 1 | 2 |
| `.PP..` | the right penguin | 2 | 3 |
| `.P..P` | the left penguin | 2 | 3 |

If the right penguin started, it would slide 2 squares and the left one 3, which is only 3 + 4 = 7 claps.

**Constraints**

- `1 <= lane.length <= 10^5`
- The answer can be larger than a 32-bit integer.
