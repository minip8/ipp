A small controller can add, subtract, compare and shift, but it has no instruction that divides. Write the routine its compiler should call for `a / b` and `a % b`, where `a` and `b` are **signed 32-bit** integers.

Return `[quotient, remainder]`:

- The quotient is rounded **towards zero**.
- The remainder is what is left: `a = quotient * b + remainder`. It is 0 or has the sign of `a`.
- If `b` is 0, return `[-1, a]`.
- If `a` is `-2^31` and `b` is `-1`, the true quotient does not fit in 32 bits. Return `[-2^31, 0]`.

Do not use `/`, `%`, floating-point numbers or a library call that divides. The tests cannot check this, but an interviewer will.

**Examples**

```
a = 47,   b = 6    ->  [7, 5]
a = -47,  b = 6    ->  [-7, -5]
a = 47,   b = -6   ->  [-7, 5]
a = 12,   b = 0    ->  [-1, 12]
```

**Constraints**

- `-2^31 <= a, b <= 2^31 - 1`
