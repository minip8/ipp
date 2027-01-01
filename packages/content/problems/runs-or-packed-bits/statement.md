A sensor logger stores a column of numbers as 64-bit words. Long runs of one value become a single word, and everything else is packed with as few bits per value as its block allows. Write the encoder, which sees the column piece by piece, and the decoder.

**Blocks**

A **run** is a longest possible stretch of equal neighbouring values. Runs of 8 or more values are *long*, the others are *short*.

- **Run block**, one word, for each long run: bit 63 is `1`, bits 32 to 62 hold the length of the run, bits 0 to 31 hold the value.
- **Packed block**, for values from short runs. The header word has bit 63 equal to `0`, the number of values `n` in bits 32 to 62 and the width `w` in bits 0 to 31. Here `w` is the number of bits needed for the largest value in the block, and at least 1. Then come the values, `w` bits each, in as few words as possible: the first value takes the lowest `w` bits of the first word, the next value the bits above it, and so on. A value that does not fit in the rest of a word continues in the lowest bits of the next word. Unused bits are `0`.

Bit 0 is the lowest bit. The blocks are in the order of the column. Values from short runs are added to the current packed block one at a time; the block is closed when it holds 64 values, when a long run comes next, or at the end of the column.

**Methods**

- `push(values)` feeds the next values of the column and returns the words that became final, in order. Nothing is decided about a run until it **ends**, which is when a different value arrives or `finish` is called. At that moment a short run is added to the packed block, and a long run closes the packed block (if it has any values) and is written after it. A packed block is written as soon as it is closed.
- `finish()` ends the column and returns the remaining words. The next `push` starts a new column.
- `decode(words)` returns the values of one whole column, given all its words in order. It has no effect on the column being encoded.

Each word is written as a string of exactly 16 lowercase hexadecimal digits, highest digit first.

**Example**

```
push([5, 5, 5, 5, 5])      -> []
push([5, 5, 5, 1, 2])      -> ["8000000800000005"]                       eight 5s, ended by the 1
push([3])                  -> []
finish()                   -> ["0000000300000002", "0000000000000039"]   three values, 2 bits each
decode(["8000000800000005", "0000000300000002", "0000000000000039"])
                           -> [5, 5, 5, 5, 5, 5, 5, 5, 1, 2, 3]
```

The last word is `1 + (2 << 2) + (3 << 4) = 57`, which is `39` in hexadecimal.

The encoder should hold only the current run and the current packed block in memory, never the whole column.

**Constraints**

- `0 <= value < 2^32`
- At most `10^5` values in all calls of `push` together, and as many in the results of all calls of `decode` together
- At most `10^4` calls; `decode` is only given words that the encoder above would write
