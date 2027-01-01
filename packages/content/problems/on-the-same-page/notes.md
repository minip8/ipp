**Approaches**
- `a / pageSize == b / pageSize` is right, and a fine way to state the meaning. The task is to do it without dividing.
- Expected: with `pageSize = 2^k`, the low `k` bits are the place inside the page and all higher bits are the page number. `pageSize - 1` has exactly the low `k` bits set. Two addresses are on one page if they agree in all higher bits: `((a ^ b) & ~(pageSize - 1)) == 0`. Shifting both right by `k` and comparing is just as good.
- Shorter still: `(a ^ b) < pageSize`, because a difference in any higher bit makes the XOR at least `2^k`.
- `pagesTouched`: page number of the last byte minus page number of the first, plus 1. The last byte is at `address + bytes - 1`.

**Common wrong turns**
- `|a - b| < pageSize`: 767 and 768 are neighbours on different pages.
- Using `address + bytes` as the last byte. It counts one page too many when the read ends exactly at the end of a page.
- Counting pages from `bytes` alone: 2 bytes can lie on 2 pages.
- C and C++: `a & mask == b & mask` compares first. It needs parentheses.
- C and C++: a mask built in a 32-bit **unsigned** type. `~(pageSize - 1)` is then widened with zeros, so differences above bit 31 are lost. (With a signed `int` the sign is extended and it happens to work.) `1 << k` in `int` is wrong from `k = 31` on.
- Treating page size 1 as special. The mask `pageSize - 1` is 0, all bits belong to the page number, and the formula holds.

**Hint ladder**
1. Write 767 and 768 in binary. Which bits tell you the page if a page has 256 bytes?
2. What does `pageSize - 1` look like in binary?
3. Which operation shows where two numbers differ?
4. For a read: which two bytes decide how many pages it touches?

**Follow-ups**
- Check that `pageSize` is a power of two. (`p > 0 && (p & (p - 1)) == 0`.)
- Start of the page of `a`, and the first page start at or after `a`. (`a & ~(p - 1)` and `(a + p - 1) & ~(p - 1)`.)
- Does a 16-byte load at `a` cross a 4096-byte page? (`(a & 4095) > 4096 - 16`.) Why does a vectorised `strlen` care? (It may read past the end of the string, but must not touch a page that might not be mapped. Aligned loads never cross a page.)
- x86-64 with four levels of page tables and 4096-byte pages: take the address apart. (Bits 0 to 11 are the offset, then four indices of 9 bits each: `(a >> (12 + 9 * level)) & 511`.)
- What if the page size is not a power of two? (The bits no longer split into page and offset, and it takes a division. This is one reason why page sizes are powers of two.)
