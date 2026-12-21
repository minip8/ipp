**Approaches**
- Expected: allocate one buffer of `blockCount · blockSize()` bytes, aligned to `alignof(std::max_align_t)` (`::operator new(bytes, std::align_val_t{...})`, `std::aligned_alloc`, or `new std::max_align_t[...]`, which is suitably aligned by construction). Thread an **intrusive free list** through the free blocks: the first bytes of each free block hold a pointer to the next free block. `allocate` pops the head, `deallocate` pushes onto the head. Both O(1), no extra memory, and LIFO reuse falls out for free (and is cache-friendly: the hottest block is reused first).
- Round the block size up: `(size + A - 1) & ~(A - 1)` with `A = alignof(std::max_align_t)`; this also guarantees room for the next pointer (A ≥ sizeof(void*)).
- Acceptable alternative: a separate array of free indices used as a stack (O(blockCount) extra memory but no aliasing tricks). Worth discussing the trade-off.
- Lazy initialisation (a "next never-used block" bump pointer plus the free list) avoids touching every block in the constructor; a nice extra, not required.

**Common wrong turns**
- Calling `new`/`malloc` per allocation, or keeping a `std::vector` / `std::stack` of free pointers that grows in `deallocate` (that is a heap allocation on the hot path unless reserved in the constructor).
- Storing bookkeeping (a header, a "next" pointer, a used flag) inside a block while it is allocated: the user owns all of its bytes. The harness fills blocks and spots the overwrite.
- Not rounding the block size, so blocks after the first are misaligned, or rounding down.
- Building the initial free list in an order that makes the first allocation come from the end; harmless here, but ask why address order might matter (prefetching, page locality).
- Releasing the buffer with the wrong deallocation function (aligned `new` must pair with aligned `delete`).
- Strict aliasing / object lifetime: writing a `void*` into raw bytes. `std::memcpy` or placement-new of a `Node { Node* next; }` is the clean way; discuss if the candidate uses a reinterpret_cast.

**Hint ladder**
1. Where could you keep track of the free blocks without allocating anything extra?
2. A free block's memory is unused. What could you store in it?
3. Make the free blocks a singly linked list whose links live inside the blocks themselves; what are allocate and deallocate then?

**Follow-ups**
- Thread safety: a mutex, then a lock-free version with an atomic head (what is the ABA problem here, and how do tagged pointers fix it?). Per-thread caches.
- Detecting a double free or a foreign pointer in debug builds (range check, a bitmap of allocated blocks).
- Growing the pool when it runs out (chain of chunks) and what that does to O(1) and to returning memory.
- A typed `ObjectPool<T>` on top (placement new / explicit destructor call), or plugging it into an STL container as an allocator; `std::pmr::unsynchronized_pool_resource`.
- How does this compare with a general-purpose allocator (size classes, fragmentation)?
