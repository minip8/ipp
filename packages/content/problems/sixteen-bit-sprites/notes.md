The report says only "16-bit to 24-bit". Let the candidate ask how the 16 bits are divided, in which order the bytes come, and what full brightness must become. The 5-6-5 split is the usual one; green gets the extra bit because the eye is most sensitive to it.

**Approaches**
- Take the channels out with shifts and masks: `r = p >> 11`, `g = (p >> 5) & 63`, `b = p & 31`.
- Scale with whole numbers: the nearest whole number to `v * 255 / m` is `(2 * 255 * v + m) / (2 * m)`, rounded down. For an odd `m`, `(255 * v + m / 2) / m` with whole-number division gives the same.
- For a whole row, compute the results once: a table of 32 entries for red and blue and one of 64 for green. Then each pixel is three look-ups. O(pixels) time.

**The well-known shortcut**
Many candidates will fill the low bits with a copy of the high bits: `(v << 3) | (v >> 2)` for 5 bits and `(v << 2) | (v >> 4)` for 6. That is a good answer in practice. It maps 0 to 0 and the maximum to 255, it needs no table, and it is never off by more than 1. But it is not always the nearest value: it differs for 4 of the 32 values (3, 7, 24, 28) and for 10 of the 64 (11 to 15 and 48 to 52). Value 3 gives 24, while `3 * 255 / 31 = 24.68`. If the candidate writes this, give full credit for the idea and then ask whether it meets the rule.

Exact and without division: `(v * 527 + 23) >> 6` for 5 bits and `(v * 259 + 33) >> 6` for 6 bits. Nobody should know these by heart; they can be checked by trying all values.

**Common wrong turns**
- Only shifting, `v << 3`: full brightness becomes 248, so white turns slightly grey.
- Rounding down: 4 becomes 32 instead of 33.
- Dividing first: `v / 31 * 255` is 0 for everything below 31.
- Treating green like the other two.
- Casting the byte buffer to `uint16_t*`. The result then depends on the byte order of the machine, and the address may not be aligned. Build the number from two bytes instead.

**Hint ladder**
1. Write one pixel in binary. How do you get the middle six bits alone?
2. What should 31 become? What does your formula give?
3. How do you round to the nearest whole number without floating point?
4. How many different inputs can one channel have?

**Follow-ups**
- Make a whole image fast. Would one table with 65536 entries be better? It saves work per pixel, but at 4 bytes per entry it takes 256 KB, which does not fit in a typical first-level cache. SIMD does 8 or 16 pixels at a time with shifts and the shortcut or the multiply formula.
- Go back from 24 to 16 bits. Dropping the low bits, `r >> 3` and `g >> 2`, returns exactly the old pixel for every value made by this conversion. For other pictures rounding is closer, and dithering hides the visible steps in smooth areas.
- Convert in place, in a buffer with room for the result. Work from the last pixel to the first, and read both bytes of a pixel before writing its three.
- The rows of the new image must start at a multiple of 4 bytes. What changes in the loop?
