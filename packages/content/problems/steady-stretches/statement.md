A weather station measures the wind once an hour. `wind[i]` is the reading of hour `i`, and it is negative if the wind blows from the east. The day is to be described by `k` **stretches**: groups of neighbouring hours that follow one another, hold at least one hour each and together cover all readings.

Each stretch is described by the average of its readings. Its **error** is the sum of the squares of the differences between each reading and that average.

Split the readings into exactly `k` stretches so that the errors of all stretches add up to as little as possible. Return the first hour of each stretch, in increasing order. The first entry is always `0`.

There is always one best split: the total error of every other split is larger by at least `0.001`.

**Example**

```
wind   = [2, 2, 3, 9, 8, 9, 4, 5], k = 3
answer = [0, 3, 6]
```

| stretch | average | error |
|---|---|---|
| 2, 2, 3 | 7/3 | 2/3 |
| 9, 8, 9 | 26/3 | 2/3 |
| 4, 5 | 9/2 | 1/2 |

The total error is 11/6. The next best split starts its stretches at hours 0, 3 and 5 and has a total error of 91/6.

**Constraints**

- `1 <= wind.length <= 400`, `-1000 <= wind[i] <= 1000`
- `1 <= k <= 8`, `k <= wind.length`
