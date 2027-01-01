Paper lanterns hang in a tree. Lantern `0` hangs from the ceiling, and every other lantern hangs from exactly one lantern above it. A lantern carries at most two others: `left[i]` hangs one step down and one step to the **left** of lantern `i`, and `right[i]` hangs one step down and one step to the **right**. A value of `-1` means that nothing hangs there.

Lanterns exactly above one another form a **column**. Return the columns from left to right, each as the list of its lantern numbers from top to bottom.

Two lanterns can end up at the same spot, at the same height in the same column. Then follow the strings from lantern `0` down to both of them: where the two ways part, the one that goes left comes first.

**Example**

```
left   = [3, 2, -1, 6, -1, -1, -1]
right  = [1, 5, -1, 4, -1, -1, -1]
answer = [[6], [3], [0, 4, 2], [1], [5]]
```

```
            0
          /   \
        3       1
      /   \   /   \
    6      4 2      5
```

Lanterns 4 and 2 hang at the same spot, directly below 0. The ways to them part at lantern 0: the way to 4 goes left.

**Constraints**

- `1 <= left.length == right.length <= 10^5`
- All lanterns hang, directly or indirectly, from lantern `0`
- No lantern is more than `500` steps below lantern `0`
