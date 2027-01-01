A small sensor on the sea floor measures the strength of every sound it hears, as a positive whole number. It should be able to report the median strength at any time, but only roughly: it is enough to know between which two powers of two the median lies.

The sensor runs for years and has room for only about 100 numbers, **however many sounds it hears**. Your class should respect that.

- `add(x)` records a sound of strength `x`.
- `middle()` returns the power of two `p` for which `p <= median < 2 * p`, or `0` if nothing has been recorded yet.

The **median** is the middle one of all recorded strengths in sorted order, repeated values included. If their number is even, it is the smaller of the two in the middle.

**Example**

```
middle()   -> 0
add(10)
add(1)
add(6)
middle()   -> 4      sorted: 1, 6, 10. The median 6 is between 4 and 8
add(1)
middle()   -> 1      sorted: 1, 1, 6, 10. The smaller middle one is 1
add(8)
add(300)
middle()   -> 4      sorted: 1, 1, 6, 8, 10, 300. The smaller middle one is 6
```

**Constraints**

- `1 <= x <= 10^15`
- At most `5000` calls
