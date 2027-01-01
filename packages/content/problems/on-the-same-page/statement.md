Memory is divided into pages of `pageSize` bytes, and `pageSize` is a **power of two**. Page 0 holds the addresses `0` to `pageSize - 1`, page 1 the next `pageSize` addresses, and so on. Implement:

- `Pages(pageSize)`: sets the size of a page.
- `samePage(a, b)`: returns `true` if the addresses `a` and `b` are on the same page.
- `pagesTouched(address, bytes)`: a program reads `bytes` bytes, the first one at `address`. Returns on how many different pages these bytes are.

Use only bit operations, shifts, comparisons, addition and subtraction: **no multiplication, division or remainder**, and no loop over addresses or pages. A library call that finds the position of a bit is fine. The tests cannot check all of this, but an interviewer will.

Addresses do not fit in 32 bits.

**Example**

```
Pages(256)
samePage(512, 700)       -> true     both on page 2
samePage(767, 768)       -> false    the last byte of page 2 and the first of page 3
samePage(900, 900)       -> true
pagesTouched(700, 68)    -> 1        bytes 700 to 767
pagesTouched(700, 69)    -> 2
pagesTouched(255, 258)   -> 3        bytes 255 to 512
```

**Constraints**

- `1 <= pageSize <= 2^52`, a power of two. A page can be a single byte.
- `0 <= a, b <= 9 * 10^15`
- `0 <= address`, `1 <= bytes`, `address + bytes <= 9 * 10^15`
- At most `2000` calls
