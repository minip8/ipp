The controller of a sauna stove receives a frame of 8 bytes from the temperature sensor again and again. For each frame it finds the temperature and decides whether the stove should be on.

Implement `SaunaStove(firstBit, width, table, coldBelow, hotAbove, steady)` with one method, `frame(bytes)`. It handles the next frame and returns `[temperature, state]`. It works in three steps.

**1. The reading.** Bit `k` of a frame is bit `k % 8` of `bytes[k / 8]`, where bit 0 of a byte is its lowest bit. The reading is in the `width` bits from bit `firstBit` on, lowest bit first. It is a **signed** number in two's complement. The other bits belong to other sensors.

The smallest number that fits into `width` bits, `-2^(width-1)`, is not a reading. It means that the sensor is **broken**.

**2. The temperature.** `table[i] = [reading, temperature]` lists known points, sorted by reading. Between two points the temperature follows the straight line, **rounded down** (towards minus infinity) to a whole number. Below the first point it is the temperature of the first point, and above the last point that of the last. If the sensor is broken, the temperature is the one of the last frame that was not broken, or `0` if there was none.

**3. The state.** The stove is `0` = off, `1` = heating or `2` = fault. It starts off. A change needs `steady` frames **in a row** that ask for it, and happens with the last of them.

| state | frames that ask for a change | new state |
|---|---|---|
| off | not broken, temperature **less** than `coldBelow` | heating |
| heating | not broken, temperature **greater** than `hotAbove` | off |
| off or heating | broken | fault |
| fault | not broken, any temperature | off |

After each change of state all counting starts again from zero with the next frame.

**Example**

```
firstBit = 4, width = 8, table = [[0, 20], [100, 90]], coldBelow = 60, hotAbove = 80, steady = 2

frame([48, 2, 0, 0, 0, 0, 0, 0])   ->  [44, 0]     bits 4 to 11 are 0010 0011 = 35; 20 + 24.5
frame([48, 2, 0, 0, 0, 0, 0, 0])   ->  [44, 1]     cold for the second time in a row
frame([0, 8, 0, 0, 0, 0, 0, 0])    ->  [44, 1]     1000 0000 = -128, broken
frame([240, 15, 0, 0, 0, 0, 0, 0]) ->  [20, 1]     1111 1111 = -1
```

**Constraints**

- `2 <= width <= 16`, `0 <= firstBit`, `firstBit + width <= 64`
- `1 <= table.length <= 1000`, `-10^5 <= reading <= 10^5`, `-10^5 <= temperature <= 10^5`, no reading twice
- `-10^5 <= coldBelow <= hotAbove <= 10^5`, `1 <= steady <= 100`
- at most 2000 frames; each byte is from 0 to 255
