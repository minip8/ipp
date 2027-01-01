A hailstone number moves up and down until it lands on 1. In one step, an even `n` becomes `n / 2` and an odd `n` becomes `3 * n + 1`.

Build a service that answers many questions about these numbers.

- `Hailstone()` starts the service.
- `steps(n)` returns how many steps it takes to get from `n` to 1. For `n = 1` that is `0`. If `n` is less than 1 it is not a hailstone number: return `-1`.
- `longest(first, last)` returns the number from `first` to `last`, both included, that takes the most steps. If several take equally many, return the smallest of them.

Every number allowed below does reach 1.

**Example**

```
Hailstone()
steps(6)        -> 8     6, 3, 10, 5, 16, 8, 4, 2, 1
steps(1)        -> 0
steps(-4)       -> -1
longest(1, 10)  -> 9     19 steps
longest(12, 13) -> 12    both take 9 steps
```

**Constraints**

- `-10^6 <= n <= 10^6`
- `1 <= first <= last <= 10^6`
- At most `10^4` calls. All ranges given to `longest` hold at most `3 * 10^5` numbers in total, counted again for every call.
