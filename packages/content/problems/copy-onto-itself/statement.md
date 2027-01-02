A boot loader runs before any library is there, so it needs its own functions to copy memory. Write two of them:

```cpp
void* copyBytes(void* dst, const void* src, std::size_t n);
void* moveBytes(void* dst, const void* src, std::size_t n);
```

- Both make the `n` bytes that start at `dst` equal to the `n` bytes that started at `src` **when the function was called**, and return `dst`.
- For `copyBytes` the caller promises that the two ranges do not overlap. For `moveBytes` they may overlap in any way, or be the same.
- No other byte changes, and no byte outside the two ranges is read.
- If `n` is 0, nothing is read or written, and both pointers may be null.
- `dst` and `src` can be any addresses; they need not be multiples of 4 or 8.

Do not use `memcpy`, `memmove`, `std::copy` or anything else that copies for you, and do not allocate memory. Copying one byte at a time is fast enough. Be ready to say how you would speed it up.

**How the tests call it**

You write only the two functions. The tests call them through these operations. `to` and `from` are positions in a buffer, counted from 0.

| Operation | What it does |
|---|---|
| `copy(text, to, from, n)` | puts `text` into a buffer, calls `copyBytes(buffer + to, buffer + from, n)` and returns the text in the buffer. If bytes next to the buffer changed, `" (wrote outside)"` is added |
| `move(text, to, from, n)` | the same with `moveBytes` |
| `returned(to, from, n)` | the positions of the addresses that `copyBytes` and `moveBytes` return, `-1` for an address outside the buffer |
| `nullAndZero()` | calls both with two null pointers and `n = 0`; for each, whether it returned a null pointer |
| `firstWrongCopy(maxOffset, maxN)` | tries every `to` and `from` up to `maxOffset` and every `n` up to `maxN` for which the ranges do not overlap. Returns the first `[to, from, n]` with a wrong buffer, `[]` if there is none |
| `firstWrongMove(maxOffset, maxN)` | the same with `moveBytes`, with overlaps |
| `wrongBytesInLargeMove(to, from, n)` | one `moveBytes` in a large buffer. Returns how many bytes of the buffer are wrong |

**Examples**

```
copy("harbour-light", 8, 0, 4)   ->  "harbour-harbt"
move("harbour-light", 2, 0, 7)   ->  "haharbouright"
move("harbour-light", 0, 2, 7)   ->  "rbour-l-light"
```

**Constraints**

- `text` has 1 to 200 printable characters, and both ranges lie inside the buffer
- `maxOffset <= 24`, `maxN <= 72`
- in the large move, `n <= 2,000,000`
