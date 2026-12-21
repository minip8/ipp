Choose a group of elements of `nums` (any subset, not necessarily contiguous) whose **bitwise AND is not zero**. Return the size of the largest such group, or `0` if every element is `0`.

**Example**

```
nums = [16, 17, 71, 62, 12, 24, 14]   ->   4
```

`[16, 17, 62, 24]` ANDs to 16, since all four have the bit worth 16 set. No five elements share a set bit.

**Constraints**

- `1 <= nums.length <= 10^5`
- `0 <= nums[i] <= 10^9`
