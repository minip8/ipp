A synthesizer saves a sound, called a patch, as a row of **unsigned 32-bit** words. To save space, several knobs share a word: each knob owns a run of neighbouring bits. Bit 0 is the lowest bit of a word, bit 31 the highest.

`knobs[i] = [word, offset, width]` says where knob `i` is stored: in `words[word]`, in the `width` bits that start at bit `offset` and go up. The lowest bit of the knob's value is at `offset`.

Return the values of all knobs as **unsigned** numbers, in the order of `knobs`.

- A knob never continues in the next word, but it can take up a whole word.
- Bits that belong to no knob can have any value.
- Two knobs may read the same bits.

Use masks and shifts, not a loop over the bits. Words are passed as 64-bit integers (`long`) only so that every unsigned 32-bit number fits; in C and C++, think about what each step would do with 32-bit types.

**Example**

```
words  = [1513910758, 4000000000]
knobs  = [[0, 0, 4], [0, 4, 9], [0, 28, 4], [1, 0, 32], [1, 31, 1]]
answer = [6, 286, 5, 4000000000, 1]
```

The first word in binary, from bit 31 down to bit 0, cut at the edges of its three knobs:

```
0101 101000111100011 100011110 0110
   5     no knob           286    6
```

**Constraints**

- `1 <= words.length <= 64`, `0 <= words[i] <= 2^32 - 1`
- `0 <= knobs.length <= 1000`
- `0 <= word < words.length`, `0 <= offset <= 31`, `1 <= width`, `offset + width <= 32`
