Somebody in a fishing club caught a fish, and the story travels from member to member. With every telling the fish changes size: when member `i` tells member `j`, its length is multiplied by `growth[i][j]`. Some members exaggerate (a factor above 1), others play it down (below 1), and the factor can differ between the two directions.

The story goes along a single chain:

- It starts with **any** member, who tells one other member, who tells another, and so on.
- No member appears in the chain twice, including the one who started it.
- It is told **at least once**, and it may stop after any telling. Not everybody has to hear it.

Return the largest factor by which the fish can have grown between the first member's version and the last one's. If everybody plays it down, this is below 1.

Entries `growth[i][i]` are always `1` and mean nothing. Answers are compared with a tolerance of `1e-6` (absolute or relative).

**Example**

```
growth = [[1,   3,   0.5, 2  ],
          [0.2, 1,   0.5, 0.9],
          [2,   1.5, 1,   0.1],
          [0.5, 2.5, 0.8, 1  ]]
answer = 10
```

The chain 2, 0, 3, 1 gives `2 * 2 * 2.5 = 10`. Member 0 would exaggerate more when talking to member 1, but 2, 0, 1 gives only 6, and going on from member 1 makes the fish smaller.

**Constraints**

- `2 <= growth.length <= 14`, and every row has as many entries as there are rows
- `0.01 <= growth[i][j] <= 100`, with at most two decimals
