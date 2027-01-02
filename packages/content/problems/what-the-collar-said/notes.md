**What this is testing**
Reading a specification closely and comparing code with it, field by field. None of the faults needs a trick, but most show only for certain values.

**The faults**
| where | the code | the specification | shows when |
|---|---|---|---|
| speed | big-endian | little-endian, the only such field | the two bytes differ |
| temperature | unsigned byte | signed | below zero |
| `align` | `size - pos % size` bytes | none if already aligned | the name has 3, 7, 11, ... letters |
| varint | 8 bits further for each byte | 7 bits | 128 seconds or more |
| checksum | modulo `0xFFFF` | modulo `0x10000` | the bytes add up to 65,535 or more |
| end of the records | not looked at | must be the start of the checksum | extra bytes, with a right checksum |

**Right, though it may look wrong**
- The checksum itself is big-endian: the general rule holds, because the table says nothing else.
- `decode` looks at the checksum before the records, so a broken record in a damaged file is `bad checksum`. That is the order asked for.
- Unknown flag bits are ignored, and a file with a count of 0 is fine.
- A reader that runs out of bytes raises `BadRecords`. The reader ends before the checksum, so a record cannot use its bytes.

**How to work through it**
1. Go through the table row by row: size, byte order, sign, condition. Tick off each row in the code.
2. Then the helpers: what does each do for its smallest and largest value, and at a boundary?
3. Then the errors: which of them can the code report at all?

**Common wrong turns**
- Repairing what the samples show and stopping there.
- Testing only files with small numbers. Times under 128, warm weather and short files hide three of the faults.
- Counting the padding from the start of the name, not of the file.

**Hint ladder**
1. Which field in the sample comes out wrong, and what does the table say about it?
2. What does `align` do for a name of three letters?
3. Which numbers can one varint byte hold? Where do the bits of the second byte belong?
4. For which files would a checksum modulo 65,535 and one modulo 65,536 agree?

**Follow-ups**
- Write the encoder, and use it for a round-trip test. What would such a test not find? (A misreading that is the same in both. You also need fixed files made by hand or by the real device.)
- Input from strangers: what must the decoder guard against? (Lengths and counts larger than the file, varints that never end, numbers that overflow.)
- A sum of bytes misses swapped bytes. What would be better? (A CRC.)
- Files of several gigabytes: read in pieces, give out one record at a time, and report a wrong checksum at the end.
- Version 2 adds a field. How should old readers deal with it? (A length for each record lets them skip what they do not know.)
