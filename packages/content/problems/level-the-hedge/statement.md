A hedge is a row of bushes, and `heights[i]` is the height of bush `i` in centimetres. Every night a gardener evens it out:

- a bush **lower than both** of its neighbours grows by 1,
- a bush **higher than both** of its neighbours is cut by 1,
- every other bush stays as it is.

All changes of one night happen **at the same time**: each bush is compared with the heights its neighbours had the evening before. The first and the last bush never change.

Return the heights once a night passes in which nothing changes. This always happens.

**Example**

```
heights = [5, 2, 6, 3, 3]
night 1 : [5, 3, 5, 3, 3]
night 2 : [5, 4, 4, 3, 3]
night 3 : no change
answer  = [5, 4, 4, 3, 3]
```

**Constraints**

- `1 <= heights.length <= 400`
- `0 <= heights[i] <= 400`
