Some hardware only works with memory that starts at a multiple of 64, 256 or 4096. The memory manager you have does not promise that. It has two functions, which behave like `malloc` and `free`:

```cpp
void* baseAlloc(std::size_t bytes);  // a new block, or nullptr if there is no memory
void baseFree(void* p);              // frees a block; p must be exactly what baseAlloc returned
```

Every address from `baseAlloc` is a multiple of 16, and nothing more is certain about it.

On top of them, write

```cpp
void* alignedAlloc(std::size_t size, std::size_t alignment);
void alignedFree(void* p);
```

- `alignedAlloc` returns an address that is a multiple of `alignment`, which is a power of two. The `size` bytes from there on belong to the caller: no other block may use them, and you may not write to them later.
- It calls `baseAlloc` **once** and asks for at most `size + alignment + 16` bytes.
- If `baseAlloc` returns `nullptr`, or if the number of bytes you would have to ask for does not fit in a `std::size_t`, it returns `nullptr`.
- For `size = 0` it returns an address like any other, which can be freed.
- `alignedFree(p)` gives the block back with one call of `baseFree`, in O(1). `alignedFree(nullptr)` does nothing.

Get memory only from `baseAlloc`, and do not keep a list or table of blocks outside that memory.

**How the tests call it**

You write only the two functions. The tests call them through these operations:

| Operation | What it does |
|---|---|
| `baseOffset(bytes)` | from now on every block of `baseAlloc` starts `bytes` after a multiple of 4096 (at first 16) |
| `allocate(size, alignment)` | calls `alignedAlloc` and fills the `size` bytes. Returns a number for the block (`0`, `1`, `2`, ...), or `-1` for `nullptr` |
| `allocateNearMax(below, alignment)` | the same with `size = SIZE_MAX - below` |
| `allocateFailing(size, alignment)` | the same, but `baseAlloc` has no memory this time |
| `free(block)` | checks that the bytes of the block are unchanged and calls `alignedFree` |
| `freeNull()` | calls `alignedFree(nullptr)` |
| `baseBlocks()` | how many blocks of `baseAlloc` are in use |
| `errors()` | the broken rules that were seen, `[]` if there are none |

**Example**

```
allocate(100, 64)        ->  0
allocate(10, 4096)       ->  1
baseBlocks()             ->  2
free(0)
baseBlocks()             ->  1
allocateFailing(10, 32)  -> -1
errors()                 ->  []
```

**Constraints**

- `1 <= alignment <= 4096`, a power of two
- `0 <= size <= 100,000`, except in `allocateNearMax`, where `0 <= below <= 10,000`
- at most 2000 operations in a test, and 300 blocks in use at a time
