A promenade is a long straight line, and positions on it are whole numbers. Lamp posts are put up along it over time, and now and then an event planner asks whether a stage would fit. Process `steps` in order:

- `[0, x]`: a post is put up at position `x`. There may already be one there, which changes nothing.
- `[1, x, r]`: would a stage centred on `x` fit? It covers every position from `x - r` to `x + r`, **both ends included**, and it fits if none of the posts put up so far stands on a covered position.

A question never builds anything, so stages do not get in each other's way.

Return a string with one character per question, in order: `1` if the stage fits and `0` if not.

**Example**

```
steps  = [[1, 10, 4], [0, 13], [1, 10, 4], [1, 10, 2], [0, 8], [1, 10, 2]]
answer = "1010"
```

| step | posts | stage covers | fits |
|---|---|---|---|
| `[1, 10, 4]` | none | 6 to 14 | yes |
| `[1, 10, 4]` | 13 | 6 to 14 | no |
| `[1, 10, 2]` | 13 | 8 to 12 | yes |
| `[1, 10, 2]` | 8, 13 | 8 to 12 | no, the post at 8 is on its edge |

**Constraints**

- `1 <= steps.length <= 10^5`
- `-10^9 <= x <= 10^9`, `0 <= r <= 10^9`
