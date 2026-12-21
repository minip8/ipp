An array `nums` of `n` **distinct** integers is hidden from you. Index `i` is a **local minimum** if `nums[i]` is smaller than each of its neighbours that exist: `nums[i] < nums[i - 1]` when `i > 0`, and `nums[i] < nums[i + 1]` when `i < n - 1`. Every such array has at least one local minimum.

Implement `findLocalMinimum(n, at)`, which returns the index of **any** local minimum. You can only read the array through `at(i)`, which returns `nums[i]` for `0 <= i < n`, and reading is expensive: you may call `at` at most

```
3 · ⌈log₂(n + 1)⌉ + 3
```

times (54 calls when `n = 10^5`). Reading outside `0 .. n - 1` is an error.

**Example**

```
nums = [9, 4, 7, 2, 5, 8, 6]   ->   1, 3 or 6
```

`nums[1] = 4` is below 9 and 7, `nums[3] = 2` is below 7 and 5, and `nums[6] = 6` is below its only neighbour 8. Any of the three is accepted.

**How it is tested.** The tests call a checker, `LocalMinimumCheck.check(nums)`, that builds `at` over `nums`, calls your `findLocalMinimum`, and returns `"ok"` when the index you return is a local minimum, you stayed within the budget and never read out of range. Otherwise it returns a message saying what went wrong.

**Constraints**

- `1 <= n <= 10^5`
- `-10^9 <= nums[i] <= 10^9`, all distinct
