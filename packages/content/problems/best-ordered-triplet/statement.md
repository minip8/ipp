The **value** of three indices `i < j < k` is `(nums[i] - nums[j]) · nums[k]`.

Return the largest value of any such triplet. If every triplet has a negative value, return `0`.

**Example**

```
nums = [12, 6, 1, 2, 7]   ->   77
```

The triplet `(0, 2, 4)` gives `(12 - 1) · 7 = 77`.

**Constraints**

- `3 <= nums.length <= 10^5`
- `1 <= nums[i] <= 10^6`
