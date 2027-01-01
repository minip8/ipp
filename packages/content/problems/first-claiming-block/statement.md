A router holds an ordered list of address blocks. An incoming address belongs to the **first** block in the list that contains it, even if a later block fits more closely.

An address is written as four numbers from 0 to 255, `"a.b.c.d"`. It stands for 32 bits: the 8 bits of `a`, then those of `b`, `c` and `d`, each with the highest bit first.

A block is written as `"a.b.c.d/n"` with `0 <= n <= 32`. It contains every address whose first `n` bits are the same as the first `n` bits of `a.b.c.d`. The other bits of `a.b.c.d` mean nothing and need not be zero.

For each address, return the index (from 0) of the first block that contains it, or `-1` if there is none.

**Example**

```
blocks    = ["172.20.5.9/16", "172.20.5.0/24", "9.9.9.9/32", "172.16.0.0/12"]
addresses = ["172.20.5.77", "172.31.0.1", "9.9.9.8"]
answer    = [0, 3, -1]
```

- `172.20.5.77` is in blocks 0, 1 and 3. Block 0 comes first.
- `172.31.0.1` is only in block 3: 20 and 16 differ from 31 in the second number, but the first 12 bits of `172.16` and `172.31` are the same.
- `9.9.9.8` differs from block 2 in the last bit.

**Constraints**

- `0 <= blocks.length <= 10^4`, `1 <= addresses.length <= 10^4`
- All blocks and addresses are valid, and no number is written with leading zeros.
