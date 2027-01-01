A camera sensor measures each point of an image as a **12-bit** sample, a number from `0` to `4095`. To save memory it writes the samples without gaps, so they do not line up with bytes. Write the code that turns such a buffer into a normal matrix, and back.

**The buffer**

A frame has `rows` rows of `cols` samples. The rows are stored one after another. Each row is laid out like this:

- The bits of a row are counted from the lowest bit of its first byte. Bits 0 to 7 are in the first byte, bits 8 to 15 in the second byte, and so on. In every byte the lowest bit comes first.
- Sample `c` of the row takes bits `12 * c` to `12 * c + 11`, with its own lowest bit first.
- After the last sample the row is filled up until its length is the smallest possible **multiple of `align` bytes**. The next row starts right there. Real hardware often uses `align = 64`.

**Methods**

- `RawFrame(rows, cols, align)` sets the format.
- `unpack(buffer)` gets the whole buffer, one number from `0` to `255` per byte, and returns the samples as `rows` lists of `cols` numbers. Bits that belong to no sample can have **any value** and must be ignored.
- `pack(samples)` does the reverse and returns the whole buffer. Bits that belong to no sample are `0`.

**Example**

```
RawFrame(2, 3, 4)
unpack([33, 67, 101, 135, 169, 7, 0, 5,
        1, 0, 0, 255, 15, 0, 0, 0])      -> [[801, 1620, 2439], [1, 0, 4095]]
pack([[801, 1620, 2439], [1, 0, 4095]])  -> [33, 67, 101, 135, 9, 0, 0, 0,
                                             1, 0, 0, 255, 15, 0, 0, 0]
```

Three samples take 36 bits, which is four and a half bytes, so each row is filled up to 8 bytes. In binary the first two bytes are `00100001` and `01000011`. Sample 0 is made of bits 0 to 11, which gives `0011 00100001`, or 801. In the fifth byte, 169, only the lower four bits belong to a sample. `pack` writes zeros in the other four, which makes it 9.

**Constraints**

- `1 <= rows, cols <= 10^4`
- `align` is a power of two from `1` to `128`.
- At most 100 calls, and at most `10^5` bytes in the buffers of all calls together
