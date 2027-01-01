A register holds an **unsigned 32-bit** value. Bit 0 is the lowest bit. Implement:

- `Register(value)`: the register starts with `value`.
- `swapNeighbours()`: swap bit 0 with bit 1, bit 2 with bit 3, and so on up to bit 30 with bit 31. Store the result and return it.
- `swapPositions(i, j)`: swap bit `i` with bit `j` and leave all other bits alone. Store the result and return it.
- `parity()`: return 1 if the number of 1-bits in the register is odd and 0 if it is even. The register does not change.

Write each of them **without a loop, recursion or a library call** that counts or reverses bits. The tests cannot check this, but an interviewer will.

Values are passed and returned as 64-bit integers (`long`) so that every unsigned 32-bit value fits.

**Example**

```
Register(75)           ...0100 1011
swapNeighbours() -> 135    ...1000 0111
parity()         -> 0      four 1-bits
swapPositions(7, 4) -> 23  ...0001 0111
swapPositions(0, 1) -> 23  both bits are 1, so nothing changes
```

**Constraints**

- `0 <= value <= 2^32 - 1`
- `0 <= i, j <= 31`, and `i` may equal `j`
- At most 2000 calls
