A layer of a network multiplies a small batch of inputs by a large table of weights. Write this matrix product in C++.

`multiply(a, b, c, rows, inner, cols)` computes `c = a * b`, where `a` has `rows` rows and `inner` columns, `b` has `inner` rows and `cols` columns, and `c` has `rows` rows and `cols` columns:

```
c[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + ... + a[i][inner-1] * b[inner-1][j]
```

- Each matrix is one block of memory, row after row: `a[i][k]` is at `a[i * inner + k]`, `b[k][j]` at `b[k * cols + j]` and `c[i][j]` at `c[i * cols + j]`.
- The numbers are unsigned 32-bit integers and wrap around: every result is taken modulo `2^32`.
- `c` does not overlap `a` or `b`. When you are called, it is **not** set to zero: it holds old values, which must not influence the result.

It has to be fast. The largest test has `rows = 96`, `inner = 2048` and `cols = 2048`, which is about 400 million multiplications in one thread. The time limit is 1000 ms. Code that is right but reads memory badly does not finish in time.

**How the tests call it**

- `product(a, b)` passes two small matrices and returns `c`.
- `checksums(rows, inner, cols, seed)` is for large ones. It fills `a` and then `b`, row after row, with the sequence `x = (x * 1664525 + 1013904223) mod 2^32` that starts from `x = seed` (the first number stored is the one after `seed`). For each row `i` of your `c` it returns `1 * c[i][0] + 2 * c[i][1] + 3 * c[i][2] + ...`, modulo `2^32`.

**Example**

```
a = [[1, 2, 0],        b = [[5, 1],        c = [[11, 9],
     [0, 1, 3]]             [3, 4],             [ 9, 4]]
                            [2, 0]]
```

`c[0][0] = 1*5 + 2*3 + 0*2 = 11`.

**Constraints**

- `1 <= rows <= 96`, `1 <= inner, cols <= 2048`
