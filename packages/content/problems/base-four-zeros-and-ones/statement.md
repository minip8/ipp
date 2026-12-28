A positive integer is **plain** if every digit of it, written in base 4, is `0` or `1`. For example 69 is plain, because it is `1011` in base 4 (64 + 4 + 1), and 6 is not, because it is `12`.

For each number in `limits`, return how many plain numbers are **strictly less** than it.

**Example**

```
limits = [66, 5]
answer = [9, 2]
```

The plain numbers below 66 are 1, 4, 5, 16, 17, 20, 21, 64 and 65. The next one is 68. Below 5 there are only 1 and 4.

**Constraints**

- `1 <= limits.length <= 10^4`
- `1 <= limits[i] <= 9 * 10^15`
