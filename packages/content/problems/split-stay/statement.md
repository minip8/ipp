A guest needs somewhere to sleep every night from night `first` to night `last`, both included, and is willing to move **once**. `freeNights[i]` lists the nights on which home `i` is free, in no particular order and possibly with repeats.

Return every pair `[a, b]` of different homes such that the guest can sleep in home `a` for the first part of the trip and in home `b` for the rest: for some night `k` with `first <= k < last`, home `a` is free on every night from `first` to `k` and home `b` on every night from `k + 1` to `last`.

A home that is free for the whole trip can still be part of a pair. Return the pairs sorted by `a`, then by `b`.

**Example**

```
freeNights = [[4, 1, 2], [3, 4, 5], [5, 2, 3, 4]]
first = 2, last = 5
answer = [[0, 1], [0, 2]]
```

Home 0 is free on night 2 (and night 4, which does not help). Homes 1 and 2 can both take over from night 3.

**Constraints**

- `1 <= freeNights.length <= 200`, with at most `20000` nights listed in total
- `0 <= first < last <= 10^9`, and every listed night is between `0` and `10^9`
