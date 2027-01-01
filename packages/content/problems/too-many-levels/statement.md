A long manual has headings nested inside headings. Item `0` is the manual itself, and every other item `i` is a heading placed directly under item `parent[i]`. `parent[0]` is `-1`. Items are numbered in no particular order, so a heading may have a smaller number than its parent.

The **level** of a heading is the number of steps from it up to item `0`: headings directly under the manual are at level 1, headings under those at level 2, and so on.

The printer allows levels 1 to `k` only. You may remove headings one at a time. When a heading is removed, everything directly under it moves up to be directly under that heading's parent. Item `0` cannot be removed.

Return the smallest number of headings to remove so that every remaining heading is at level `k` or less.

**Example**

```
parent = [-1, 0, 1, 1, 2, 0]
k = 2
answer = 1
```

Heading 4 is at level 3, under 2, under 1. Removing heading 2 puts heading 4 directly under 1, at level 2.

**Constraints**

- `1 <= parent.length <= 10^5`
- `parent[0] = -1`, and the other entries describe a single tree with item `0` at the top
- `1 <= k <= 10^5`
