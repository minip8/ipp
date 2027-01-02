**What this is testing**
Whether the candidate can state the difference between `memcpy` and `memmove`, and finds the right copy direction without a table of cases. Then how they make it fast.

**Approaches**
- `copyBytes`: cast to `unsigned char*`, loop.
- `moveBytes`: if `dst < src`, copy from the front; otherwise from the back. From the front, a byte is written only to places the source has already been read from, because `dst` runs behind `src`. The other case is the mirror image.
- No test for "do they overlap at all" is needed: without overlap both directions are right.
- A temporary buffer also works, but needs memory. Not allowed here.

**Common wrong turns**
- Only one direction. From the front with `dst > src`, the first bytes are repeated over the rest.
- The directions the wrong way round.
- Counting down with an unsigned index: `for (size_t i = n - 1; i >= 0; i--)` never ends. Use `while (n--)`.
- Returning the moved pointer instead of `dst`.
- Copying words and forgetting the tail, or writing whole words past the end.
- `if (!dst || !src) return nullptr;` is harmless but not a cure: a null pointer with `n > 0` is a fault of the caller.
- Strictly, `<` on pointers into different objects is unspecified; `std::less` or a comparison as `uintptr_t` is safe.

**About the compiler**
GCC recognises such loops at `-O2` and may replace them with a call of `memcpy` or `memmove`. So timing the byte loop shows little, and somebody who writes the real `memcpy` this way gets a function that calls itself (`-fno-builtin` or `-fno-tree-loop-distribute-patterns` prevents it). Therefore the tests do not measure speed.

**Hint ladder**
1. Draw both ranges on a strip of paper, with `dst` two bytes after `src`. Copy by hand. What goes wrong?
2. Which byte could you copy first without losing anything?
3. When is the other end the right one to start from?

**Follow-ups**
- Make it faster: bytes until `dst` is aligned, then words or vectors, then the tail. If `src` is then not aligned, use unaligned loads, or load aligned words and merge neighbours by shifting.
- Why is `*(uint64_t*)p` a problem in C++ apart from alignment? (Strict aliasing.) How do the real libraries get around it?
- Does a word-by-word copy from the front still work for `moveBytes` if `dst` is only three bytes before `src`? (Yes: a store ends five bytes into the word just loaded, and the next load begins after that word.)
- When is a DMA engine better than the processor? (Large blocks; but think of set-up time and of the cache.)
- Two threads copy into the same buffer: what has to be agreed?
