The shelves of a shop have small electronic labels, numbered from `0` to `n - 1`. Each label shows one number.

- `ShelfLabels(n)` sets up `n` labels that all show `0`.
- `read(label)` returns the number that `label` shows now.
- `write(label, number)` makes one label show `number`.
- `writeAll(number)` makes **every** label show `number`. Single labels can be changed again afterwards.

`read`, `write` and `writeAll` must each take constant time, however many labels there are. The constructor may take time proportional to `n`.

**Example**

```
ShelfLabels(4)
write(2, 350)
read(2)        -> 350
read(0)        -> 0
writeAll(199)
read(2)        -> 199
write(0, 120)
read(0)        -> 120
read(3)        -> 199
```

**Constraints**

- `1 <= n <= 2 * 10^6`
- `0 <= label < n`
- `-10^9 <= number <= 10^9`
- At most `10^5` calls
