**Approaches**
- Subtract `b` until nothing is left: right, but up to 2^31 steps (`a = -2^31`, `b = 1`).
- Expected: long division in binary. Go through the bits of `|a|` from the highest. Shift the remainder left, bring down the next bit, and if the remainder is at least `|b|`, subtract `|b|` and set that bit of the quotient. 32 steps, whatever the input.
- Also fine: double `|b|` while it still fits into what is left, subtract that multiple and start again from `|b|`. That is at most about 32 * 32 steps, or 2 * 32 if the doubled values are walked back down.

Put the signs on at the end: the quotient is negative if exactly one of `a` and `b` is, and the remainder follows `a`.

**The lowest value**
`-2^31` has no positive partner in 32 bits, so `abs(a)` overflows, which is undefined in C and C++. Take the size as unsigned: `0u - (unsigned)a`. Ask for a version without 64-bit types if the candidate reaches for `long long`. For `-2^31 / -1` the unsigned quotient is 2^31, whose bits read as a signed number are `-2^31`, so the required answer needs no special case.

**Why these odd results?**
They are what a RISC-V divide instruction returns: it does not trap. An x86 processor raises an exception in both cases, and in C and C++ both are undefined.

**Common wrong turns**
- Dividing by zero falls through to the main loop. It subtracts 0 at each step and sets every quotient bit, which is -1 for `a >= 0` but becomes 1 after the sign is put on for `a < 0`. Test `b == 0` first.
- Using Python's `//` or `>>` as a check for negative numbers: both round down, so `-47 // 6` is -8.
- Doubling `|b|` in a signed 32-bit type until it is larger than `|a|`: for a large `|a|` it overflows first.

**Hint ladder**
1. How do you do long division on paper? What does it look like in base 2?
2. Which multiples of `b` can you make with shifts only?
3. Solve it for unsigned numbers. What do the signs change?

**Follow-ups**
- Skip the leading steps that cannot give a 1. (Count leading zeros: start from the difference in length of `|a|` and `|b|`.)
- Divide by a power of two with one shift. What about negative `a`? (An arithmetic right shift rounds down; add `2^k - 1` first when `a` is negative.)
- Dividing by a constant known at compile time. (Multiply by a scaled reciprocal and keep the high part.)
- Round down instead of towards zero. (If the remainder is not 0 and the signs of `a` and `b` differ, subtract 1 from the quotient and add `b` to the remainder.)
- Can the shifted remainder overflow 32 bits if `a` and `b` are unsigned? (No: it is never larger than the part of `a` read so far. Dividing a 64-bit number by a 32-bit one is different: for `b > 2^31` it can need 33 bits.)
