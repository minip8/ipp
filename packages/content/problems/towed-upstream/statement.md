A river delta has `n` landing stages, numbered `0` to `n - 1`, joined by channels. `channels[i] = [up, down, fee]` is a channel whose water flows from stage `up` to stage `down`.

Your raft has no engine. It drifts **with** the water for free. To go through a channel **against** the water, from `down` to `up`, you have to be towed, which costs that channel's `fee`, every time you do it.

Return the smallest total of fees for a trip from stage `start` to stage `goal`, or `-1` if there is no way to get there.

**Example**

```
n = 5, start = 0, goal = 4
channels = [[1, 0, 5], [1, 2, 7], [4, 2, 2], [3, 0, 1], [4, 3, 8], [2, 3, 6]]
answer = 7
```

You are towed from 0 to 1 for 5, drift from 1 to 2, and are towed from 2 to 4 for 2. The trip by stage 3 alone costs 1 + 8 = 9.

**Constraints**

- `1 <= n <= 3 * 10^4`, `0 <= channels.length <= 3 * 10^4`
- `0 <= up, down < n`, `up != down`, `1 <= fee <= 10^9`
- Two stages may be joined by several channels, in the same or in opposite directions.
- `0 <= start, goal < n`; they may be the same stage
