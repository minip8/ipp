A tracker on a dog sled notes the distance covered in every 10 seconds of a run. `metres[i]` is the number of metres covered in interval `i`. Within one interval the sled moves at a constant speed, and `0` means that it stood still.

Find the part of the run that covers **exactly** `stretch` metres at the highest average speed. It may begin and end at any moment, also part-way through an interval.

Return that speed in metres per second as a fraction in lowest terms, `[numerator, denominator]`. A whole number has the denominator 1. If the whole run is shorter than `stretch` metres, return an empty array.

**Example**

```
metres  = [20, 50, 60, 10]
stretch = 80
answer  = [40, 7]
```

The fastest 80 metres are the last 20 metres of interval 1, which take 4 seconds, and all 60 metres of interval 2, which take 10 seconds. That is 80 metres in 14 seconds, or 40/7 metres per second.

**Constraints**

- `1 <= metres.length <= 10^5`
- `0 <= metres[i] <= 500`
- `1 <= stretch <= 10^6`
