**Approach**
- Keep the current chunk, the position of its first unread character, and whether the last chunk has been seen. `read(n)` repeats: if the chunk is used up, fetch the next one (or stop if the log is finished); then copy as much as both the chunk and `n` allow. Each character is copied a constant number of times.

**How it is built up in an interview**
1. One single call of `read`: loop over chunks, cut the last one to length.
2. Several calls: what was cut off has to be kept for the next call.
3. The end of the log: short reads, empty reads, and no fetching after the end.

**Common wrong turns**
- Throwing away the rest of a chunk when the read is satisfied.
- Removing the characters from the front of the stored string after each read. Many small reads from one long chunk then copy the rest of the chunk again and again, which is quadratic. Move a position instead.
- Reading the whole log in the constructor or on the first read.
- Fetching when a read uses the stored characters up exactly. The next chunk is not needed until the next read, and `read(0)` never needs one.
- Recognising the end only by an empty chunk. A short chunk that is not empty is also the last one, and one more call is not allowed.
- Reserving room for `n` characters up front. `n` may be 10^9 with five characters left.
- Building the result by `result = result + piece`, which is quadratic when one read spans many chunks.

**Hint ladder**
1. After `read(3)` on a chunk of five characters, what do you have to remember?
2. Write down the two reasons for which the copying loop can stop.
3. How long does it take to read a chunk of a million characters one character at a time?

**Follow-ups**
- The caller passes a buffer to fill. How do you save a copy on large reads? (Once the stored rest is used up, and while at least `size` characters are still wanted, fetch straight into the caller's buffer.)
- Add `peek(n)`, or `readLine()`. (The stored rest may now span several chunks, so keep a queue of chunks.)
- `fetch` can fail half-way through a large read. What should the caller get, and what must not be lost? (Keep the characters already taken, so that a later read returns them.)
- `fetch` may return short chunks before the end, as a network socket does. How is the end recognised then? (It needs a separate sign, usually an empty chunk.)
- Two threads call `read`. (A lock around the whole call; otherwise the pieces of two reads mix.)
