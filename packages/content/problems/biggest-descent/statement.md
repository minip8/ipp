A mountain trail has a marker post every hundred metres, and `heights[i]` is the height of post `i` in metres. The trail is always walked from post `0` towards the last post.

A hiking club plans many possible day stages. `stages[q] = [first, last]` is a walk from post `first` to post `last`, both included.

The **descent** of a stage is the most height a walker can have lost between one post of the stage and the same or a later post of it: the largest value of `heights[i] - heights[j]` with `first <= i <= j <= last`. The trail may go up and down in between. If a stage never goes down, its descent is `0`.

Return the descent of every stage, in the order of `stages`.

**Example**

```
heights = [500, 620, 580, 610, 540, 700]
stages  = [[0, 5], [2, 5], [0, 1]]
answer  = [80, 70, 0]
```

- Posts 0 to 5: from 620 at post 1 down to 540 at post 4.
- Posts 2 to 5: from 610 at post 3 down to 540 at post 4.
- Posts 0 to 1: the trail only climbs.

**Constraints**

- `1 <= heights.length <= 3 * 10^4`, `0 <= heights[i] <= 10^9`
- `1 <= stages.length <= 10^4`
- `0 <= first <= last < heights.length`
