Write a positive number in some base. It is a **summit number** in that base if all of this holds:

- none of its digits is zero,
- no digit appears twice,
- every digit that is neither the first nor the last is larger than both of its neighbours.

A number with one or two digits has no inner digits, so the third rule says nothing about it.

Write a class `Summits` with two methods:

- `isSummit(n, base)` returns whether `n` is a summit number in base `base`.
- `count(base)` returns how many summit numbers have **at most four digits** in base `base`. For base 10 these are the summit numbers from 1 to 9999.

In bases above 10 a digit can be larger than 9. In base 16, for example, 755 has the digits 2, 15 and 3, because `755 = 2 * 256 + 15 * 16 + 3`.

**Example**

```
isSummit(275, 10)  // true:  7 is larger than 2 and 5
isSummit(213, 10)  // false: 1 is not larger than its neighbours
isSummit(755, 10)  // false: 5 appears twice
isSummit(755, 16)  // true:  2, 15, 3
count(3)           // 4:     1, 2, 12 and 21, written in base 3
```

**Constraints**

- `1 <= n <= 10^15`
- `2 <= base <= 2 * 10^5`
- At most `1000` calls in total. Testing the numbers one by one in `count` is too slow.
