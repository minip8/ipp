A server records its free disk space each minute in `nums`. For a block of `k` consecutive minutes, the space you can count on is the **minimum** over that block.

Return the largest such minimum over all blocks of `k` consecutive minutes.

**Example**

```
nums = [8, 2, 4, 6, 5, 1], k = 3   ->   4
```

The blocks are `[8, 2, 4]`, `[2, 4, 6]`, `[4, 6, 5]` and `[6, 5, 1]`, with minimums 2, 2, 4 and 1. The largest is 4.

**Constraints**

- `1 <= k <= nums.length <= 10^5`
- `0 <= nums[i] <= 10^9`
