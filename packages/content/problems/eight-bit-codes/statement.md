A device stores readings as 8-bit codes from -128 to 127 to save space. Each channel has its own **scale** `s`, the distance between two neighbouring codes, and its own **zero point** `z`, the code that stands for the reading 0.

`Quantizer(observed)` sets up one channel per row. `observed[c]` holds sample readings of channel `c`, and may be empty. For each channel:

- `lo` is the smallest sample, or 0 if no sample is below 0. `hi` is the largest sample, or 0 if no sample is above 0.
- `s = (hi - lo) / 255` and `z = round(-128 - lo / s)`.
- If `lo` and `hi` are both 0, use `s = 1` and `z = 0`.

The class has three methods:

- `zeroPoints()` returns `z` for every channel, in order.
- `quantize(channel, values)` returns the code of each value: `round(v / s) + z`. A result below -128 becomes -128 and a result above 127 becomes 127.
- `dequantize(channel, codes)` turns each code `q` back into a reading: `round((q - z) * s)`.

`round` gives the nearest whole number. A number exactly halfway between two goes to the **even** one: 2.5 becomes 2, 3.5 becomes 4 and -2.5 becomes -2. `s` is an exact fraction and must not be rounded, and every result must be exact.

**Example**

```
Quantizer([[-100, 30, 410], []])    channel 0: lo = -100, hi = 410, s = 2
zeroPoints()                -> [-78, 0]
quantize(0, [0, 5, 7])      -> [-78, -76, -74]    5 / 2 = 2.5 becomes 2, 7 / 2 = 3.5 becomes 4
quantize(0, [1000, -101])   -> [127, -128]
dequantize(0, [-78, -74])   -> [0, 8]
quantize(1, [3, 200])       -> [3, 127]
```

**Constraints**

- `1 <= observed.length <= 1000`, at most `10^5` samples in total
- Samples and values are between `-10^9` and `10^9`; codes are between `-128` and `127`
- At most `1000` calls, with at most `10^5` values and codes in total; `channel` is always valid
