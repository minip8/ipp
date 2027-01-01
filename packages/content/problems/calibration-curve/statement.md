A home-made thermometer shows a number on its dial, but not degrees. At some numbers the true temperature was measured with a better thermometer: `points[i] = [dial, temperature]`, in no particular order.

Convert each number in `readings` to a temperature:

- **Same number measured several times.** First replace these points by one point with the average of their temperatures, **rounded down**.
- **Between two points.** The temperature follows the straight line between the two neighbouring points. At a point it is the temperature of that point.
- **Outside the points.** If `extend` is `true`, the line through the two lowest points goes on below them, and the line through the two highest points goes on above them. If `extend` is `false`, the temperature stays at that of the lowest or the highest point.
- **Only one point** left after the first step: every reading has its temperature.

Return the temperatures in the order of `readings`, each **rounded down** to a whole number. Rounding down always goes towards minus infinity: `-2.5` becomes `-3`.

**Example**

```
points   = [[30, 100], [20, 60], [10, 40], [20, 71]]
readings = [15, 25, 30, 42, 0]
extend   = true
answer   = [52, 82, 100, 142, 15]
```

Number 20 was measured twice: the average of 60 and 71 is 65.5, so the point is `[20, 65]`.

| reading | line | exact | answer |
|---|---|---|---|
| 15 | from `[10, 40]` to `[20, 65]` | 52.5 | 52 |
| 25 | from `[20, 65]` to `[30, 100]` | 82.5 | 82 |
| 30 | at a point | 100 | 100 |
| 42 | from `[20, 65]` to `[30, 100]`, continued | 142 | 142 |
| 0 | from `[10, 40]` to `[20, 65]`, continued | 15 | 15 |

With `extend = false` the last two answers are `100` and `40`.

**Constraints**

- `1 <= points.length, readings.length <= 10^5`
- `-10^9 <= dial, readings[i] <= 10^9`, `-10^6 <= temperature <= 10^6`
