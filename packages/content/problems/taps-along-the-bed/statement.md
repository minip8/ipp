A long flower bed has plants at the positions `plants`, in metres from one end. You may put in exactly `taps` water taps, anywhere along the bed: also between whole metres, at the position of a plant, or several at the same place.

Every plant is watered from the tap nearest to it. Dragging the hose gets harder the longer it is, so a plant at distance `d` from its tap costs `d * d`.

Return the smallest possible total cost over all plants. Answers are accepted within `1e-6` absolute or relative error.

**Example**

```
plants = [20, 4, 8, 22, 3]
taps   = 2
answer = 16.0
```

Put the taps at 5 and 21. The plants at 3, 4 and 8 cost `4 + 1 + 9`, and those at 20 and 22 cost `1 + 1`.

**Constraints**

- `1 <= plants.length <= 100`
- `0 <= plants[i] <= 10^4`, in any order; several plants may share a position
- `1 <= taps <= plants.length`
