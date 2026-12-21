For a non-negative integer `x`, let `rev(x)` be `x` with its decimal digits reversed, dropping any leading zeros: `rev(123) = 321`, `rev(120) = 21`, `rev(7) = 7`.

A pair of indices `(i, j)` with `i < j` is **balanced** when

```
nums[i] + rev(nums[j]) == nums[j] + rev(nums[i])
```

Return the number of balanced pairs in `nums`. The count can be large, so return it **modulo `10^9 + 7`**.

**Example**

```
nums = [42, 11, 1, 97]   ->   2
```

The balanced pairs are `(0, 3)`: `42 + rev(97) = 42 + 79 = 121` and `97 + rev(42) = 97 + 24 = 121`; and `(1, 2)`: `11 + 1 = 1 + 11`.

**Constraints**

- `1 <= nums.length <= 10^5`
- `0 <= nums[i] <= 10^9`
