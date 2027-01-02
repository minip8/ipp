A driver places buffers at boundaries: multiples of 8, 64, 4096 and so on. Write two **macros** for it:

- `ROUND_UP(x, a)`: the smallest multiple of `a` that is at least `x`
- `ROUND_DOWN(x, a)`: the largest multiple of `a` that is at most `x`

`x` is an unsigned integer of 32 or 64 bits. `a` is a power of two and may have any integer type, also a narrower one than `x`. The result always fits into the type of `x`.

The macros are used in many places by people who do not look inside. So they must work

- for **any expression** as an argument, and as a part of any larger expression,
- with the **full width** of `x`,
- with `x` evaluated **exactly once**. (Nobody passes an `a` with side effects.)

**How the tests use them**

Here `uint64_t x, y`, `unsigned a` and `int k` hold the values of the test:

| Operation | Expression |
|---|---|
| `up(x, a)` | `ROUND_UP(x, a)` |
| `down(x, a)` | `ROUND_DOWN(x, a)` |
| `upOfChoice(big, x, y, k)` | `ROUND_UP(big ? x : y, 1 << k)` |
| `downOfUnion(x, y, k)` | `ROUND_DOWN(x \| y, 1u << k)` |
| `gap(x, a)` | `ROUND_UP(x, a) - ROUND_DOWN(x, a)` |
| `unused(total, x, a)` | `total - 2 * ROUND_UP(x, a)` |
| `evaluations()` | how often `ROUND_UP(next(), 8)` and `ROUND_DOWN(next(), 8)` call the function `next` |

**Examples**

```
up(21, 16)                 ->  32
up(32, 16)                 ->  32
down(21, 16)               ->  16
upOfChoice(true, 9, 70, 2) ->  12
unused(100, 9, 4)          ->  76
```

**Constraints**

- `0 <= x, y <= 2^52`, `0 <= total <= 2^52`, and `unused` never goes below 0
- `1 <= a <= 2^30` and `0 <= k <= 30`
