**What this is testing**
Bit tricks with powers of two, and everything that can go wrong with a macro. Five minutes of code; the value is in the questions about it.

**Approaches**
- Masks: `((x) + (a) - 1) & ~((a) - 1)` and `(x) & ~((a) - 1)`, in outer parentheses, with the mask in the width of `x`: `~((decltype((x) + 0))(a) - 1)`, or simply `~((uint64_t)(a) - 1)`. `decltype` (and `typeof` in C) does not evaluate `x`.
- Without `~` on a narrow type: `((x) + (a) - 1) / (a) * (a)`. Right for every `a`, not only powers of two, and there is no mask that could be too narrow. The compiler makes shifts of it if `a` is a constant.
- `-(a)` is the same mask as `~((a) - 1)`, with the same question about its width.
- A macro that calls an inline function template: the clean answer in C++. Say so, then ask for the C version.

**Common wrong turns**
- Missing parentheses: around `x` (`c ? x : y` takes the rest of the macro into its last branch), around `a` (`1 << k - 1` is `1 << (k - 1)`), around the whole (`2 * ...`, `... - ...` bind tighter than `&`).
- The mask in the width of `a`. With `unsigned a`, `~(a - 1)` has 32 bits and is extended with zeros, so the upper half of a 64-bit `x` disappears. With `int a` the same code works, because the sign is extended. That is why such a bug stays hidden for years.
- `((x) % (a) ? (x) + (a) - (x) % (a) : (x))` evaluates `x` several times.
- `x + a` instead of `x + a - 1`: one boundary too far if `x` is a multiple already.

**Hint ladder**
1. What do all multiples of 8 have in common in binary?
2. How can rounding up become rounding down of another number?
3. Write down what the preprocessor makes of `ROUND_DOWN(x | y, 1u << k)`.
4. How many bits does your mask have, if `a` is an `unsigned` and `x` a `uint64_t`?

**Follow-ups**
- Overflow: `ROUND_UP` near the largest value wraps to 0. Who should check? (If the result fits, `x + a - 1` fits too: ask for the reason.)
- Check at compile time that a constant `a` is a power of two.
- How can a macro evaluate each argument only once in C? (GNU statement expressions with `typeof`, or an inline function.)
- Is the address `p` aligned to `a`? How many bytes are missing to the next boundary? (`-p & (a - 1)`)
