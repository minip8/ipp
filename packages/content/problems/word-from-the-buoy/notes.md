An easy problem about care: every read must be preceded by a check that the byte is there, and the layout has to be followed exactly.

**Approach**
1. Fewer than 8 bytes: even `n` may be missing, so the message is cut off.
2. Read `n`. The check byte is at index `8 + n`, so at least `9 + n` bytes are needed.
3. Put the larger numbers together with shifts, highest byte first: `value = value << 8 | byte`. Split byte 2 with `>> 4` and `& 15`.
4. XOR bytes 0 to `7 + n` and compare with the check byte.

O(n) time.

**Common wrong turns**
- Reading `bytes[7]` before checking the length, or checking only for 9 bytes and not for the data.
- Testing `length == 9 + n`, which rejects a message with extra bytes after it.
- Taking the last byte of the input as the check byte, or XOR-ing the whole input: wrong as soon as there are extra bytes.
- XOR over the data only, without the first 8 bytes.
- Returning zeros when the check byte is wrong. The decoded values are still wanted.
- In C++, building the time in a signed `int`: from 2^31 on it comes out negative.
- Copying four bytes into an integer with `memcpy` or a pointer cast. On a little-endian machine, such as any PC, the bytes end up in the wrong order.

**Hint ladder**
1. How many bytes do you need before you may look at `n`? And how many in total after that?
2. The bytes 1 and 44 make the 16-bit number 300. How do you compute that?
3. Where exactly is the check byte if more bytes follow it?

**Follow-ups**
- Which errors does the XOR miss? (Two flips of the same bit position in different bytes, and bytes in the wrong order. It finds every single flipped bit outside byte 7. A flip in `n` moves the place where the check byte is looked for, and the byte there can fit by chance. A CRC finds many more.)
- The result for a cut-off message looks like a message of zeros with a wrong check byte. How would you design the return type? (An optional, or a separate status: complete, cut off, wrong check.)
- The bytes arrive as an endless stream in pieces of any size. (Keep a buffer and the number of bytes still needed. Decode only when a whole message is there, and keep the rest for the next one.)
- A byte is lost in the stream. How do you find the start of the next message? (As it stands nothing marks a start. Begin each message with a fixed pattern. After a wrong check byte, move on by one byte from the failed start, not by a whole message, and look for the pattern again. The pattern can also turn up in the data, so only a correct check confirms it.)
- Write the encoder. What should a test for both of them check? (Decoding an encoded message gives the same fields back; then flip single bits outside byte 7 and cut the message at every length.)
