**Approaches**
- Expected: keep `(value, count)` for the current run and a list of at most 64 pending values. When a different value arrives, settle the old run: under 8, append its copies to the pending list and write a block each time it reaches 64; otherwise write the pending block and then the run word. `finish` settles the last run and writes what is pending. O(1) memory, O(1) amortised per value.
- Packing and unpacking: an accumulator and a count of its filled bits, or the position `i * w` split into word `i * w / 64` and offset `i * w % 64`.

**How it is built up in an interview**
1. Run-length only: one word per run, count high, value low. `decode` must invert it.
2. Streaming: only the current run in memory.
3. Data without runs costs 64 bits per value, so add the packed block and a rule for choosing.

**Common wrong turns**
- Forgetting the last run, or the last partly filled word.
- Signed shifts: bit 63 set makes a signed word negative, and `>>` then copies the sign. Use unsigned 64-bit words.
- `1 << 32` or `1 << w` on a 32-bit int. For a value that straddles two words, `value >> (64 - offset)` is undefined at offset 0.
- Mixing up the two kinds of end: a run continues across calls of `push`, and so does the packed block.
- Checking the limit of 64 only after a whole short run was appended: the block may be passed in the middle of the run.
- Width 0 when all values of the block are 0.
- Python: integers do not wrap, so mask to 64 bits when an accumulator is cut.

**Hint ladder**
1. What must you remember between two values if only runs exist?
2. When exactly do you know that a run is short? Where do its values go then?
3. Write one function that settles a finished run. Who calls it?

**Follow-ups**
- Why 8? A run word costs 64 bits, and cutting a packed block in two costs another 64-bit header. A run of `c` values of width `w` saves `c * w` packed bits, so the break-even depends on `w`. With `w = 1` a run of 8 is a loss; with `w = 32` it pays even with the extra header.
- A run longer than 2^31 - 1. (Write several run words.)
- Negative values. (Zigzag coding, so that small magnitudes stay small.) Sorted timestamps. (Store differences.)
- Random access to value `i` without decoding everything. (An index of block starts; inside a packed block the position is computed.)
- Corrupt input: which checks should `decode` make on the header before it reserves memory?
