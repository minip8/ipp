For every non-empty contiguous subarray of `nums`, take the bitwise OR of its elements. Return how many **different** values you get.

**Example**

```
nums = [1, 2, 4]   ->   6
```

The subarrays give `1`, `2`, `4`, `1|2 = 3`, `2|4 = 6` and `1|2|4 = 7`: six different values.

**Constraints**

- `1 <= nums.length <= 5 · 10^4`
- `0 <= nums[i] <= 10^9`
