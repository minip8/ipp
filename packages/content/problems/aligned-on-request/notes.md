**What this is testing**
Pointer arithmetic, alignment by mask, and where to keep what `free` will need. The code is about ten lines; most of the talk is about edge cases.

**Approaches**
- Expected: ask for `size + (alignment - 1) + sizeof(void*)` bytes. Step over room for one pointer, round up to the alignment, and store the address from `baseAlloc` in the eight bytes before the result. `alignedFree` reads it back.
- Store the distance to the start of the block instead of the address. With at least 16 spare bytes before the result it may be a small number; `posix_memalign` and friends do it inside the allocator.
- Rounding up is `(a + alignment - 1) & ~(alignment - 1)` on a `uintptr_t`. For an alignment that is not a power of two use `%`.

**Is the stored pointer itself aligned?**
Yes: `baseAlloc` gives multiples of 16, so after stepping over 8 bytes the address is a multiple of 8, and rounding up to any power of two keeps that. Ask the candidate to explain it. `memcpy` avoids the question.

**Common wrong turns**
- Rounding up first and storing the pointer before the result only if there is room. If the base address is already aligned, there is no room: the pointer lands before the block.
- Asking for `size + alignment` only, without a reason. Because blocks start at multiples of 16, it is enough from alignment 8 up. For 1, 2 and 4 the eight bytes of the pointer do not fit, and the caller's bytes run past the end.
- No overflow check, or a check of `size + alignment` that forgets the eight bytes. `SIZE_MAX - 5` then becomes a tiny block.
- Passing the aligned address to `baseFree`.
- Rounding with a mask of type `unsigned`, or keeping the address in an `int`, which cuts a 64-bit address.
- Not testing the result of `baseAlloc` before doing arithmetic with it.
- A global map from aligned to original address: works, but needs memory and a lock of its own. Not allowed here.

**Hint ladder**
1. How many extra bytes are needed in the worst case, so that an aligned address is surely inside the block?
2. `alignedFree` gets only one address. What does it need to know, and where could you have left it?
3. What if the base address is aligned already?
4. For which sizes does your addition go wrong?

**Follow-ups**
- `alignedRealloc`: why can one not simply call `realloc` on the base block? (The block may move to an address with another offset, so the contents would have to be shifted.)
- Alignment to 4096 wastes almost a page per block. How does an allocator avoid it? (Take whole pages and keep the bookkeeping elsewhere, or carve many aligned blocks out of one large area.)
- Detect a pointer that did not come from `alignedAlloc`: a magic number next to the stored address, in debug builds. What can it not detect?
- What do `std::aligned_alloc`, `posix_memalign` and `operator new(size, std::align_val_t)` offer?
