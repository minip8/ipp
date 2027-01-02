A chip has a clock: an unsigned 64-bit counter that never stops. The processor can read only 32 bits at a time, so the clock has two registers:

- `readHigh()` returns the upper 32 bits of the counter at this moment.
- `readLow()` returns the lower 32 bits of the counter at this moment.

The clock goes on between two reads. Usually only a few ticks pass. But your code can be interrupted at any point, and then **any number** of ticks can pass, even more than `2^32`.

Write `readTime(readHigh, readLow)`. It returns a value which the 64-bit counter really had at some moment **during this call**: not less than at the start of the call, and not more than at its end.

You may read registers at most **20 times** in one call. One more read stops the test with an error. In every test, at most 5 of the pauses between two reads in a call change the upper half of the counter.

**How the tests call it**

You write only `readTime`. The tests simulate the clock:

`timeOutsideCall(high, low, ticks)` starts a clock at `high * 2^32 + low` and calls `readTime` once. Just before the first read of a register `ticks[0]` ticks pass, just before the second read `ticks[1]`, and so on; when the list is used up, 1 tick passes before each read. The result tells how far your value is **outside** the call:

- `0` if the counter had your value during the call
- a negative number if your value is from before the call: your value minus the counter at the start
- a positive number if the counter has not got there yet: your value minus the counter at the end of the call

**Example**

```
high = 1, low = 4294967294, ticks = [1, 1, 1, 1]
```

The counter starts at `0x1FFFFFFFE`, two ticks before the lower half runs over.

- If a call first reads the upper half (`1`) and then the lower half (`0`), and puts them together as `0x100000000`, the result is `-4294967294`: that time was long ago.
- If a call returns `0x1FFFFFFFF` or `0x200000000` after these two reads, the result is `0`.

**Constraints**

- `0 <= high < 2^31`, `0 <= low < 2^32`
- `0 <= ticks.length <= 30`, `0 <= ticks[i] <= 2^34`
