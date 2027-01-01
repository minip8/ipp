Write a class `DeferredArray` that puts off work until somebody needs the result.

- `DeferredArray(values)` holds the given integers.
- `map(fn)` returns a **new** `DeferredArray` of the same length, whose element at each position is `fn` of this array's element there. It takes constant time and does **not** call `fn`. This array is unchanged and can be mapped again, so arrays can form a tree.
- `find(value)` returns the first position that holds `value`, or `-1`.

The functions are expensive, so calls to them are counted:

- `find` works from left to right and computes nothing to the right of the position it returns.
- The function given to one `map` runs **at most once for each position**. Every result is kept, and is used again by later `find` calls on the same array and on all arrays derived from it.

Chains can be very long: an array may be the result of 50,000 maps, one after another.

**How the tests work**

The tests drive your class through numbered arrays. Array `0` is `DeferredArray(values)`.

| test operation | what it does |
|---|---|
| `map(id, op, x)` | calls `map` on array `id` and returns the number of the new array: 1, 2, 3, ... |
| `mapMany(id, op, x, times)` | maps `times` times in a row, each time from the array just made; only the last one gets a number |
| `find(id, value)` | calls `find` on array `id` |
| `calls()` | the total number of function calls so far, over all arrays |

The function is `v + x` for `op = "add"`, `v * x` for `"mul"`, `min(v, x)` for `"min"` and `max(v, x)` for `"max"`.

**Example**

```
values = [4, 7, 1, 7]
map(0, "add", 1)   -> 1     array 1 stands for [5, 8, 2, 8]
calls()            -> 0
find(1, 8)         -> 1
calls()            -> 2     only positions 0 and 1 were needed
map(1, "mul", 10)  -> 2     array 2 stands for [50, 80, 20, 80]
find(2, 20)        -> 2
calls()            -> 6     three "mul" calls, and one more "add" call for position 2
```

**Constraints**

- `0 <= values.length <= 1000`; every element of every array fits in a 32-bit integer
- At most `2000` test operations and `1 <= times <= 50000`; at most `10^5` maps and at most `2 * 10^5` function calls are needed in one test
- In C++, `map` returns a pointer to an array made with `new`. No array is destroyed before the test ends, so an array may point to the one it came from.
