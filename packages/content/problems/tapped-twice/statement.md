At a music festival visitors pay by holding their wristband to a reader at a stall. The readers are slow to answer, so people hold the wristband there again, and one purchase ends up in the log several times.

`taps[i] = [band, stall, cents, time]` is one line of the log: the number of the wristband, the number of the stall, the amount and the time in seconds. The log is in **no particular order**, and the same line can appear more than once.

Two taps with the same band, the same stall **and** the same amount belong to the same purchase if their times are **at most 60 seconds** apart. This carries over: if tap A belongs with B and B belongs with C, all three are one purchase, even if A and C are more than 60 seconds apart.

Return one row `[band, stall, cents, time]` for every purchase, with the time of its **earliest** tap. Sort the rows by time, then by band, then by stall, then by amount, each from small to large.

**Example**

```
taps   = [[8, 2, 450, 130],
          [8, 2, 450, 20],
          [5, 2, 450, 75],
          [8, 2, 900, 80],
          [8, 2, 450, 75],
          [8, 2, 450, 191]]
answer = [[8, 2, 450, 20],
          [5, 2, 450, 75],
          [8, 2, 900, 80],
          [8, 2, 450, 191]]
```

Band 8 paid 450 at stall 2 at the times 20, 75, 130 and 191. The first three are one purchase, as they are 55 seconds apart each time. The last one comes 61 seconds after the one before, so it is a new purchase.

**Constraints**

- `1 <= taps.length <= 10^5`
- `1 <= band, stall, cents <= 10^9`, `0 <= time <= 10^9`
