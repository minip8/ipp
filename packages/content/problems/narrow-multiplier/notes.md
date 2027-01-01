Anyone can write `a * b` here and pass. The point is the version that keeps to the processor's rules, so ask how large each intermediate value can get.

**Approach**
Cut both numbers into 16-bit halves and multiply as on paper, with "digits" in base 2^16:

```
ll = aLow * bLow      lh = aLow * bHigh
hl = aHigh * bLow     hh = aHigh * bHigh

middle = (ll >> 16) + (lh & 0xFFFF) + (hl & 0xFFFF)
low    = (middle << 16) | (ll & 0xFFFF)
high   = hh + (lh >> 16) + (hl >> 16) + (middle >> 16)
```

`middle` is a sum of three 16-bit numbers, so it stays below 2^18 and its carry is simply `middle >> 16`. `high` cannot overflow, because it is the upper half of a product that fits in 64 bits.

**The other way to carry**
Add `lh + hl` in 32 bits. This sum can need 33 bits. The carry is lost exactly when the result is smaller than one of the terms (`sum < lh`), and it is worth 2^16 in the high word. Adding `sum << 16` to `ll` can carry again, this time worth 1. Both checks are needed.

**Common wrong turns**
- Losing the carry of `lh + hl`. Small inputs never show it; two numbers of all ones do.
- Adding that carry to the high word as 1 instead of `1 << 16`.
- In C or C++, multiplying two `uint16_t` values: they are promoted to signed `int`, and 65535 * 65535 overflows it, which is undefined. Keep the halves in `uint32_t`.
- Shift and add, one bit at a time: right, but 32 rounds of two-word additions instead of four multiplications.

**Hint ladder**
1. Write each number as `high half * 2^16 + low half` and expand the product.
2. Which bits of the result does each of the four products touch?
3. What is the largest value each of your sums can have? Where does the part above 32 bits go?

**Follow-ups**
- Signed operands. (Multiply the bit patterns as unsigned. Then, if `a` is negative, subtract `b` from the high word, and if `b` is negative, subtract `a`, all modulo 2^32. The low word is the same as for unsigned.)
- Only the low 32 bits are wanted. (Three multiplications: `hh` does not reach them.)
- The full result with three multiplications. (`lh + hl = (aHigh + aLow) * (bHigh + bLow) - hh - ll`, but those sums can need 17 bits, which the multiplier does not take. Using differences instead, `lh + hl = hh + ll - (aHigh - aLow) * (bHigh - bLow)`: their sizes fit in 16 bits and the sign is handled apart. The middle sum still needs 33 bits.)
- Is three better than four here? (Often not: a multiplication on such a chip may cost little more than an addition, and the three-way version needs more additions and tests.)
- Numbers of `n` words each. (The same schoolbook scheme with a running carry, `n^2` word products.)
