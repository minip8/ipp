A weather balloon sends its readings by radio, in frames. Every frame begins with the same 32-bit **marker**. The receiver was switched on in the middle of the transmission, so it does not know where a byte of the sender begins: the marker can start at **any bit** of what was recorded.

`data` holds the recording, one byte (0 to 255) per entry. Within a byte, the **most significant bit** arrived first. Number the bits of the whole recording from `0` in the order they arrived, so bit `0` is the top bit of `data[0]` and bit `8` is the top bit of `data[1]`.

`marker` is the 32-bit pattern as a number from `0` to `2^32 - 1`. Its most significant bit is sent first, and leading zeros are part of the pattern.

Return the number of the bit at which the **first** complete marker starts, or `-1` if there is none.

**Example**

```
data   = [0x0A, 0xBC, 0xDE, 0xF1, 0x23]
marker = 0xABCDEF12
answer = 4
```

In bits, `data` is `0000 1010 1011 1100 ...`. The marker `1010 1011 1100 ...` starts at bit 4 and ends at bit 35.

The tests show all numbers in decimal.

**Constraints**

- `0 <= data.length <= 2 * 10^4`
- `0 <= data[i] <= 255`
- `0 <= marker < 2^32`
