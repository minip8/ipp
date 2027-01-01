A small processor has 32-bit registers, but its multiplier is narrow: it takes two **unsigned 16-bit** numbers and gives their 32-bit product. Additions, shifts and masks work on 32 bits, and a carry out of bit 31 is lost.

Multiply two **unsigned 32-bit** numbers `a` and `b` on this processor. The product can need 64 bits, so return it as two unsigned 32-bit words `[high, low]`, where `a * b = high * 2^32 + low`.

Keep to the rules of the processor:

- Both sides of every multiplication are at most `2^16 - 1`.
- No value you compute is larger than `2^32 - 1`. In particular, no 64-bit product or sum.

The tests cannot check these rules, but an interviewer will. Words are passed as 64-bit integers (`long`) only so that every unsigned 32-bit number fits.

**Examples**

```
a = 100000,      b = 100000      ->  [2, 1410065408]
a = 65536,       b = 65536       ->  [1, 0]
a = 4294967295,  b = 4294967295  ->  [4294967294, 1]
```

In the first, the product is 10000000000, which is `2 * 4294967296 + 1410065408`.

**Constraints**

- `0 <= a, b <= 2^32 - 1`
