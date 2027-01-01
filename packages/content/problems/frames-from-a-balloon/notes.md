**How it is built up in an interview**
1. The marker starts at a byte. Comparing four bytes at each position is fine; so is a 32-bit window that takes in one byte at a time.
2. The marker starts at any bit: this problem.
3. The data arrives in chunks, and some bits may be wrong (see the follow-ups).

**Approaches**
- At every bit position, build the 32 bits that follow and compare. About 32 steps per position, and easy to get wrong at the end of the data.
- Expected: a 32-bit window. For each arriving bit, `window = (window << 1) | bit`, and compare once at least 32 bits have arrived. If the bit just read is number `k`, the marker starts at `k - 31`. O(bits) time, O(1) memory.
- Fewer steps: keep 64 bits, add a whole byte, then compare the 8 alignments with `(window >> shift) & 0xFFFFFFFF` for `shift` from 7 down to 0. The larger shift is the earlier position.

**Common wrong turns**
- Comparing before 32 bits have arrived. A window that starts as 0 "finds" a marker with leading zeros too early, with a negative start. Marker 0 on short data shows it.
- Signed types in C: `1 << 31`, a right shift of a negative number, or a `char` byte that sign-extends and fills the window with ones. Use `uint32_t` and `uint8_t`.
- In Python the window has to be cut to 32 bits by hand.
- Loading four bytes through a `uint32_t*`: on a little-endian machine the bytes come out reversed, the address may be unaligned, and it breaks the aliasing rules.
- Taking the lowest bit of each byte first.
- After a mismatch, going on behind the bits that did match. The real marker may start inside them.

**Hint ladder**
1. You have compared the 32 bits starting at one position. What changes for the next position?
2. Which single number could hold the last 32 bits seen?
3. When is that number complete for the first time?

**Follow-ups**
- The data comes in chunks and a marker can span two of them: keep the window and the count of bits seen between the calls. Nothing else has to be stored.
- Accept up to `t` wrong bits: `popcount(window ^ marker) <= t`. Ask what happens to false alarms: on random data one position matches with a chance of `C(32, 0..t) / 2^32`, which is 33 times as high for `t = 1` as for `t = 0`.
- The payload can contain the marker by chance. How does the receiver decide? (Check that another marker follows one frame length later, use a checksum, or have the sender stuff bits so the pattern cannot occur.)
- What makes a good marker? (One that does not match a shifted copy of itself, so a near miss by a few bits is not taken for the start. All zeros is the worst choice.)
- Make it fast on a long recording: table lookups by byte, or several positions at a time with SIMD.
