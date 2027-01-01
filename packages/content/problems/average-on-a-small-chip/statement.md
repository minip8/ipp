A float in a harbour measures the height of the water, above or below a mark on the quay, and stores every reading as a **signed 32-bit** integer. Its chip has no floating-point unit and no integers wider than 32 bits.

Return the average of all readings in `heights`, **rounded down** to a whole number: towards minus infinity, so `2.5` becomes `2` and `-2.5` becomes `-3`.

Keep to the rules of the chip:

- No floating-point numbers.
- Every value you compute, at every step, lies between `-2^31` and `2^31 - 1`. The sum of the readings can be far outside that range.

The tests cannot check these rules, but an interviewer will. In Python, whose integers grow without limit, keep to them as well.

**Examples**

```
heights = [4, -9, 2]                 ->  -1
heights = [2147483647, 2147483646]   ->  2147483646
```

In the first, the sum is -3 and the average is exactly -1. In the second, the average is 2147483646.5.

**Constraints**

- `1 <= heights.length <= 10^5`
- `-2^31 <= heights[i] <= 2^31 - 1`
