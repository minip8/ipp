Coffee cups leave rings on a tablecloth. A ring is a **circle line**: the area inside it does not belong to it. For each pair of rings, say how the two lie to each other.

`pairs[i] = [x1, y1, r1, x2, y2, r2]` describes two rings, the first with centre `(x1, y1)` and radius `r1`, the second with centre `(x2, y2)` and radius `r2`. Return one word per pair, in the order of `pairs`:

| word | meaning |
|---|---|
| `"same"` | the rings are equal: same centre and same radius |
| `"concentric"` | same centre, different radii |
| `"outside"` | they touch in exactly one point, and neither ring lies within the other |
| `"inside"` | they touch in exactly one point, and one ring lies within the other |
| `"crossing"` | they have exactly two points in common |
| `"apart"` | different centres and no point in common, whether they lie side by side or one within the other |

The answer must be exact: two rings that miss each other by a hair do not touch.

**Example**

```
pairs  = [[0, 0, 2, 6, 8, 8], [0, 0, 5, 3, 0, 4], [1, 1, 9, 2, 1, 3]]
answer = ["outside", "crossing", "apart"]
```

The centres of the first pair are 10 apart, which is exactly `2 + 8`. In the third pair the small ring lies within the large one without reaching it.

**Constraints**

- `1 <= pairs.length <= 2 * 10^5`
- `-10^9 <= x1, y1, x2, y2 <= 10^9`
- `1 <= r1, r2 <= 10^9`
