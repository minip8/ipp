An old handheld game stores its sprites with 16 bits per pixel. A new screen wants 24 bits per pixel. Convert one row of pixels.

**Old format.** A pixel is a 16-bit number made of three channels:

| bits | channel | values |
|---|---|---|
| 11 to 15 | red | 0 to 31 |
| 5 to 10 | green | 0 to 63 |
| 0 to 4 | blue | 0 to 31 |

Bit 0 is the lowest bit. Each pixel takes two bytes in `row`. If `lowFirst` is `true`, the byte with bits 0 to 7 comes first; otherwise the byte with bits 8 to 15 comes first.

**New format.** Each channel is a byte from 0 to 255, and a pixel is three bytes in the order red, green, blue.

The brightness of a channel, as a part of its maximum, must stay as close as possible to what it was. A channel with value `v` out of a maximum of `m` (31 or 63) becomes the **whole number nearest to `v * 255 / m`**. So 0 stays 0, and full brightness becomes 255. The exact value is never halfway between two whole numbers.

Return the bytes of the new row, pixel by pixel.

**Example**

```
row      = [100, 253]
lowFirst = true
answer   = [255, 174, 33]
```

The pixel is `253 * 256 + 100 = 64868`, or `11111 101011 00100` in binary: red 31, green 43, blue 4. Green becomes `43 * 255 / 63 = 174.05`, rounded to 174, and blue becomes `4 * 255 / 31 = 32.90`, rounded to 33.

**Constraints**

- `0 <= row.length <= 2 * 10^5`, and the length is even.
- `0 <= row[i] <= 255`
