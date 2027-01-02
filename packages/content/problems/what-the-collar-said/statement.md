Sled dogs wear collars that write binary files. The code in the editor is meant to decode them by the specification below, but it was written in a hurry and **does not follow it everywhere**. Find the places where it is wrong and repair them. The specification is right.

`decode(data)` gets the bytes of one file, each from 0 to 255, and returns lines of text.

**The file**

Whole numbers are unsigned and big-endian (highest byte first), unless the table says otherwise. Signed numbers are in two's complement.

| part | size in bytes | content |
|---|---|---|
| magic | 2 | `0x44 0x47` |
| version | 1 | 1 |
| flags | 1 | bit 0 (the lowest): fixes carry a temperature. Ignore the other bits. |
| collar | 2 | number of the collar |
| count | 2 | number of records |
| name length | 1 | number of letters in the dog's name |
| name | as given | ASCII letters |
| padding | 0 to 3 | as few bytes as are needed for the next part to start at a position divisible by 4, counted from the start of the file, which is position 0. Their values do not matter. |
| start | 4 | time in seconds |
| records | | `count` records, one after another |
| checksum | 2 | the sum of all bytes before it, modulo 65,536 |

**A record** starts with its kind, 1 byte, and the time since the record before it (for the first record: since `start`) as a varint.

- **Kind 1, a fix.** Then follow: speed, 2 bytes, **little-endian**; metres moved east, 2 bytes, signed; metres moved north, 2 bytes, signed; and, only if the flag says so, the temperature, 1 byte, signed.
- **Kind 2, a rest.** Nothing follows.

A **varint** has 1 to 4 bytes. Each byte holds 7 bits of the number in its lower bits, and the lowest 7 bits of the number come first. The highest bit of a byte is 1 if another byte follows. For example, `0x85 0x02` is 5 + 2 * 128 = 261.

**The result**

The first line is `collar <number> <name>`. Then comes one line for each record, with its time in seconds: the start plus everything that has passed since.

```
collar 12 Juno
1700 speed 310 moved -4 15 temperature -21
1790 rest
```

The part `temperature ...` is missing if the file has no temperatures. If something is wrong, the result is a single line, the first of these that applies:

1. `bad header`: fewer than 10 bytes, or the magic or the version is wrong
2. `bad checksum`: the last 2 bytes of the file are not the checksum of all bytes before them
3. `bad records`: the parts between the version and the checksum do not exactly fill the space there (too few bytes or too many), or a record has another kind

**Constraints**

- `0 <= data.length <= 30,000`
- Every time is below `2^32`, and no varint has more than 4 bytes.
