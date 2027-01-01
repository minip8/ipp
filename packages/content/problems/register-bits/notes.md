**Approaches**
- `swapNeighbours`: take the even bits with `0x55555555` and the odd bits with `0xAAAAAAAA`, move each set by one and join them: `((x & 0x55555555) << 1) | ((x & 0xAAAAAAAA) >> 1)`.
- `swapPositions`: if the two bits are equal there is nothing to do; if they differ, flip both with XOR. Without a branch: `d = ((x >> i) ^ (x >> j)) & 1; x ^= (d << i) | (d << j)`.
- `parity`: fold the word onto itself. XOR of the two halves has the same parity as the whole, so `x ^= x >> 16`, then 8, 4, 2, 1, and bit 0 is the answer. Five steps for 32 bits.

**How it is built up in an interview**
1. Neighbours in one byte, with a loop if the candidate likes.
2. No loop.
3. 32 bits: only the masks get longer.
4. Two arbitrary positions, then parity.

**Common wrong turns**
- Shifting before masking with the wrong mask: `(x << 1) & 0x55555555` keeps the wrong bits. Either order works if the mask fits where the bits are at that moment.
- A signed 32-bit type in C or C++: `>>` on a negative number copies the sign bit, and `1 << 31` on an `int` is best avoided. Use `uint32_t` and `1u`.
- In Python, or with a 64-bit type, the left shift must not leave bits above bit 31. Masking with `0x55555555` first ensures that.
- Flipping both bits without checking that they differ: two equal bits would both change.
- The XOR swap trick on two variables: here both bits live in the same word, so XOR with one combined mask is simpler.

**Hint ladder**
1. Which bits move up and which move down?
2. Can you pick all the bits that move up with one operation?
3. For two positions: what are the cases, and in how many of them does the word change?
4. For parity: what does XOR of two bits say about their sum?

**Follow-ups**
- Count the 1-bits. Clearing the lowest one with `x &= x - 1` takes one step per 1-bit; adding neighbours in groups of 1, 2, 4, 8 and 16 bits takes five steps whatever the value.
- Reverse a whole byte: swap neighbours, then neighbouring pairs (`0x33`, `0xCC`), then the two halves. With two more rounds this reverses 32 bits.
- Parity of a large buffer: XOR the words together first and fold once at the end.
- Finish parity with a table: after folding down to 4 bits, `(0x6996 >> (x & 15)) & 1`.
