Return the length of the longest non-empty contiguous subarray of `nums` whose sum is **at most** `k`, or `0` if there is none.

Elements may be **negative**.

**Example**

```
nums = [3, -2, 5, 1, -4, 2], k = 2   ->   5
```

`[-2, 5, 1, -4, 2]` sums to exactly 2. The whole array sums to 5, which is too much.

**Constraints**

- `1 <= nums.length <= 10^5`
- `-10^9 <= nums[i] <= 10^9`
- `-10^14 <= k <= 10^14`
