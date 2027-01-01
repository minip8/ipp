A short warm-up. The formula takes a minute or two; the time goes into the full-width case and the hardware questions below.

**Approach**
Bring the field down to bit 0, then cut off everything above it: `(words[word] >> offset) & ones(width)`. Constant work per knob.

**The full-width case**
`(1u << width) - 1` is undefined in C and C++ for `width == 32`, because a shift must be smaller than the width of the type. On x86 a run-time shift by 32 usually acts like a shift by 0, which makes the mask 0 and the answer 0. Either treat 32 on its own, or write `~0u >> (32 - width)`, where the shift stays between 0 and 31. A 64-bit solution never meets this trap, and the tests pass 64-bit integers, so ask about it.

**Common wrong turns**
- Masking first with a mask that is not shifted, and shifting afterwards.
- No mask at all: right only for a knob that ends at bit 31.
- Keeping the word in a signed `int`. Its right shift copies the sign bit into the top, and a full-width value with bit 31 set comes back negative.
- Counting `offset` from the highest bit.

**Hint ladder**
1. How do you get the lowest four bits of a word? And four bits somewhere in the middle?
2. Which number has ones in exactly the lowest `width` bits?
3. Try `offset = 0`, `width = 32` with 32-bit types.

**Variant: one status register**
A single 32-bit word with a fixed layout, say two flag bits, a 3-bit mode and a data byte, to be split into named fields. It is the same formula with constants. Look for named masks and shifts instead of bare numbers.

**Follow-ups**
- Why not a C struct with bit-fields laid over the word? (The compiler decides the order of bit-fields and how they are packed, so the layout is not portable. Masks are.)
- A knob may continue in the lowest bits of the next word. (Join the two words into a 64-bit number, `high << 32 | low`, then shift and mask as before. Do not read past the last word when the knob ends in it.)
- Write a knob back. (Clear the field with `& ~(mask << offset)`, then OR in `(value & mask) << offset`.)
- The patch arrives as bytes, highest byte first. (Build each word from its four bytes with shifts. That works on any machine, while copying the bytes into an integer works only if the machine has the same byte order.)
- Signed knobs in two's complement. (With `s = 1 << (width - 1)`, the value is `(x ^ s) - s`, computed in a type wider than the field.)
- The word is a device register where writing 1 clears a flag. (Write a word with a 1 for that flag only. Reading, OR-ing and writing back would also clear every other such flag that was read as 1.)
