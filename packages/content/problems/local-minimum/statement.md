An array `nums` of `n` **distinct** integers is hidden from you. Index `i` is a **local minimum** if `nums[i]` is smaller than the elements directly before and after it. An element at either end of the array has only one neighbour to beat, and a single element is always a local minimum.

Implement `findLocalMinimum(n, at)`. It returns the **index** of a local minimum. If there are several, return any one of them; there is always at least one.

You can only read the array by calling `at(i)`, which returns `nums[i]`. Reading is expensive, so you may call `at` at most

```
3 · ⌈log₂(n + 1)⌉ + 3
```

times. For `n = 10^5` that is 54 calls. Going over the limit, or reading outside `0 .. n - 1`, stops the test with an error.

**Examples**

```
nums = [9, 6, 4, 7, 8]         ->   2             nums[2] = 4 is below 6 and 7
nums = [9, 4, 7, 2, 5, 8, 6]   ->   1, 3 or 6     the values 4, 2 and 6
```

The samples show the whole array as `nums`, but your function receives only `n` and `at`.

**Constraints**

- `1 <= n <= 10^5`
- `-10^9 <= nums[i] <= 10^9`, all distinct
