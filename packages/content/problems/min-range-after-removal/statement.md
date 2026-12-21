The **range** of a list of numbers is its largest value minus its smallest.

You are given an array `nums` and an integer `k`. Remove exactly one contiguous block of `k` elements from `nums`; the elements before and after the block stay. Return the smallest range the remaining elements can have.

**Example**

```
nums = [3, 9, 1, 4, 5], k = 2   ->   2
```

Removing `[9, 1]` leaves `[3, 4, 5]`, whose range is `5 - 3 = 2`. Removing `[3, 9]` leaves `[1, 4, 5]` (range 4), and the other two choices do no better.

**Constraints**

- `1 <= k < nums.length <= 10^5`
- `1 <= nums[i] <= 10^9`
