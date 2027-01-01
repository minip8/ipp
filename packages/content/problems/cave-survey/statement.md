A cave has `n` chambers numbered `0` to `n - 1`. Chamber `0` is the entrance. From chamber `i` a left passage leads down to chamber `left[i]` and a right passage to chamber `right[i]`; `-1` means there is no such passage. Every chamber can be reached from the entrance in exactly one way, so the cave is a binary tree.

- The **depth** of a chamber is the number of passages between the entrance and it.
- The **reach** of a passage is the number of chambers on the longest way down that begins with it. A missing passage has reach `0`.
- A chamber is **even** if the reaches of its left and right passages differ by at most one, and the chambers directly below it are even too. A chamber with no passages down is even.

Return one row `[chamber, depth, even]` per chamber, where `even` is `1` or `0`. List a chamber first, then everything down its left passage, then everything down its right passage.

**Example**

```
left   = [3, -1, -1, -1, 2]
right  = [1, 4, -1, -1, -1]
answer = [[0, 0, 0], [3, 1, 1], [1, 1, 0], [4, 2, 1], [2, 3, 1]]
```

```
    0
   / \
  3   1
       \
        4
       /
      2
```

Chamber 1 has reach 0 on the left and 2 on the right, so it is not even. Chamber 0 has reaches 1 and 3.

**Constraints**

- `1 <= n <= 10^5`, and `left.length = right.length = n`
- No chamber is deeper than `2000`.
