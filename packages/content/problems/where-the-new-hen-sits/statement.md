A henhouse has nest boxes in a row, numbered from `0`. There are `n` hens, and hen `i` sits in box `hens[i]`, which is one of the boxes `0` to `n - 1`. Several hens can share a box.

Soon a new hen arrives. She always takes the **empty box with the lowest number**. If the boxes `0` to `n - 1` are all taken, that is box `n`.

Before she arrives, you may move **at most one** hen, and only to a box with a **higher** number than the one she sits in now. Box `n - 1` is the last one you may move her to. It does not matter whether the box is empty or taken.

Return every box that the new hen can end up in, in increasing order and each box once.

**Example**

```
hens   = [1, 0, 4, 1, 2, 7, 4, 0]
answer = [2, 3, 5]
```

| move | taken boxes | the new hen takes |
|---|---|---|
| none | 0, 1, 2, 4, 7 | 3 |
| the hen in box 2 to box 6 | 0, 1, 4, 6, 7 | 2 |
| one of the hens in box 1 to box 3 | 0, 1, 2, 3, 4, 7 | 5 |

No other move leads to a different box.

**Constraints**

- `1 <= hens.length <= 10^5`
- `0 <= hens[i] < hens.length`
