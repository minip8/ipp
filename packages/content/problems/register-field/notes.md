A short warm-up. The formula takes two minutes; the time goes into the edge cases and the hardware questions below.

**Approach**
With `width = end - start + 1`, build a mask of `width` ones at `start`, clear the field, then put in the shifted value cut to the mask:

```
mask   = ones(width) << start
result = (word & ~mask) | ((value << start) & mask)
```

**The full-width case**
`(1u << width) - 1` is undefined in C and C++ for `width == 32`, because a shift must be smaller than the width of the type. On x86 a run-time shift by 32 usually acts like a shift by 0, which gives an empty mask and writes nothing. Either handle 32 on its own or write `(~0u >> (32 - width)) << start`, where the shifts stay between 0 and 31 for every non-empty field. The tests pass 64-bit integers, so a 64-bit solution does not meet this trap: ask about it.

**Common wrong turns**
- Only `word | (value << start)`: old ones in the field survive.
- No mask on the value: a wide value spills into the next field.
- `width = end - start`.
- `1 << 31` on a signed `int`, which is undefined in C and in C++ before C++14; use unsigned constants.
- An empty field: with `start > end` the width is zero or negative, and a negative shift is undefined (an error in Python).

**Hint ladder**
1. Which bits may change? Can you make a number with ones exactly there?
2. What has to happen to the old bits of the field before the new ones go in?
3. Try `start = 0`, `end = 31` with 32-bit types.

**Follow-ups**
- Copy the `n` bits whose highest is bit `p` from word A to the same place in word B, as a macro. No shifting of A is needed: `(B & ~mask) | (A & mask)`. Put every argument and the whole macro in parentheses, and note that an argument used twice is evaluated twice (`p++`). Why prefer an inline function?
- Read a field, unsigned and then signed (sign extension).
- The word is a device register. Why `volatile`? (So that the compiler neither drops nor merges the accesses. It does not make the update atomic.)
- An interrupt handler or another core writes a different field of the same register. Read, change and write back is three steps, so one update can be lost: take a lock (and keep the interrupt out while holding it), or use set and clear registers if the device has them.
- Some status bits are cleared by writing 1 to them. What does a plain read-modify-write do there? (It clears every such bit that was read as 1.)
