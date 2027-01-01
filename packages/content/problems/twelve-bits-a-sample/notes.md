The report leaves the bit order open. Ask the candidate which order they assume before they write code; the statement then fixes one. They should also say that a real version takes `const uint8_t*` and writes `uint16_t`.

**Approaches**
- Bit by bit: bit `k` of sample `c` is bit `12c + k` of the row. Slow, but hard to get wrong, and a good check for the fast version.
- Sample by sample: the sample starts in byte `12c / 8`, at bit 0 if `c` is even and at bit 4 if it is odd. Read two bytes, shift, mask with `0xFFF`.
- Expected: two samples are exactly three bytes, so take them together:
  `s0 = b0 | (b1 & 0xF) << 8` and `s1 = b1 >> 4 | b2 << 4`.
  The reverse is `b0 = s0 & 0xFF`, `b1 = s0 >> 8 | (s1 & 0xF) << 4`, `b2 = s1 >> 4`.

All of them are O(rows * cols).

**The row length**
`used = (12 * cols + 7) / 8` bytes hold the samples, and `stride = (used + align - 1) / align * align`. For a power of two, `(used + align - 1) & ~(align - 1)` is the same. Row `r` starts at `r * stride`.

**Common wrong turns**
- Treating the buffer as one long stream of samples and forgetting that each row starts afresh.
- Padding with `align - used % align`, which adds a whole extra block when the row already fits exactly.
- Rounding `12 * cols / 8` down when `cols` is odd.
- Reading three bytes for the last sample of an odd row. It has only two, and if it is the last row without padding, the third one is outside the buffer. With `align = 64` this happens for `cols = 85`, which takes exactly 128 bytes.
- Not masking the middle byte, so that bits of the neighbour or of the filling get into the sample.
- `char` in C or C++ is often signed. A byte above 127 then becomes negative and its sign bits spoil the OR. Use `uint8_t`.

**Hint ladder**
1. How many bytes does one row of 3 samples need before it is filled up? One of 4 samples?
2. Where does row `r` start?
3. In which bytes are samples 0 and 1? And samples 2 and 3?
4. After how many samples does the pattern repeat?

**Follow-ups**
- The other bit order, highest bit first: `s0 = b0 << 4 | b1 >> 4` and `s1 = (b1 & 0xF) << 8 | b2`. Another layout in use puts the upper eight bits of both samples in the first two bytes and the two lower halves in the third.
- Make it fast. Work on four samples (six bytes) at a time from one 64-bit load, or use SIMD: a byte shuffle copies the right two bytes to each 16-bit lane, then shift and mask. Loads that are wider than the data must not run past the end of the buffer. Rows are independent, so threads can share them.
- Does the byte order of the machine matter? Not for code that works on single bytes. It does matter once you load 16 or 64 bits at a time.
- Unpack one row in place, in a buffer that is large enough for the result. Go from the last pair to the first: the 16-bit results of a pair start at or after its packed bytes, so nothing that is still needed gets overwritten if you read all three bytes of a pair before writing.
- What does the padding buy? If the buffer itself is aligned, every row starts at an aligned address, often the start of a cache line, which suits DMA and SIMD.
