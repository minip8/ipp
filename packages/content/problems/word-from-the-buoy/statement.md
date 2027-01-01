A buoy far out at sea sends short radio messages to the coast. The receiver hands you the bytes of one message as numbers from 0 to 255. Decode them.

| byte | content |
|---|---|
| 0 and 1 | number of the buoy, 16 bits, higher byte first |
| 2 | upper four bits: version of the format; lower four bits: urgency |
| 3 to 6 | time of sending, unsigned 32 bits, highest byte first |
| 7 | `n`, the number of data bytes, 0 to 255 |
| 8 to 7 + `n` | the data bytes |
| 8 + `n` | check byte |

The check byte is **correct** if it equals the XOR of **all** bytes before it, from byte 0 to the last data byte.

Return a list of whole numbers: `[ok, buoy, version, urgency, time, data...]`, with the data bytes one by one at the end.

- `ok` is 1 if the check byte is correct and 0 if not. With a wrong check byte the other values are returned **just as they were decoded**.
- If the message is cut off, so that any byte of the table is missing, return `[0, 0, 0, 0, 0]`, even if some of the fields did arrive.
- The receiver may go on recording for a while. Ignore all bytes after the check byte.

**Example**

```
bytes  = [3, 232, 37, 101, 10, 200, 64, 3, 18, 0, 77, 117]
answer = [1, 1000, 2, 5, 1695205440, 18, 0, 77]
```

`3 * 256 + 232` is 1000. Byte 2 is 37, or `0010 0101`, which gives version 2 and urgency 5. Three data bytes follow byte 7, and the XOR of the first eleven bytes is 117.

**Constraints**

- `0 <= bytes.length <= 1000`
- `0 <= bytes[i] <= 255`
