Low-latency code avoids calling `malloc` on the hot path. A **pool allocator** gets one large piece of memory up front, splits it into equal **blocks**, and then hands blocks out and takes them back in constant time.

Implement `PoolAllocator` at global scope (no namespace):

```cpp
class PoolAllocator {
public:
    PoolAllocator(std::size_t blockSize, std::size_t blockCount);
    ~PoolAllocator();
    PoolAllocator(const PoolAllocator&) = delete;
    PoolAllocator& operator=(const PoolAllocator&) = delete;

    void* allocate();              // a free block, or nullptr if every block is in use
    void deallocate(void* p);      // gives a block back; nullptr does nothing
    std::size_t blockSize() const; // the usable size of each block
    std::size_t available() const; // how many blocks are free
};
```

- The constructor obtains **all** the memory the pool will ever use (any way you like), and the destructor releases it. The pool starts with `blockCount` free blocks.
- `allocate()` and `deallocate()` run in **O(1)** time and **never allocate heap memory**.
- Every block is aligned to `alignof(std::max_align_t)` (16 on the judge). `blockSize()` is the requested size rounded **up** to a multiple of that alignment, and blocks do not overlap.
- While a block is allocated, all of its bytes belong to the caller: the pool must not write into it.
- Freed blocks are reused **most recently freed first**: after `deallocate(p)`, the next `allocate()` returns `p`.
- `deallocate` is only called with a block this pool handed out that is currently allocated, or with `nullptr`.

**How the tests work**

You write only `PoolAllocator`. Each test is a list of calls such as the ones in the example below. The calls are functions of our test harness, which runs your class and reports what it did. The **expected output** of a call is the value it should return; a call shown without one returns nothing.

The harness, `PoolHarness`, holds at most one `PoolAllocator` and drives it. Each test call performs one operation:

| Test call | What the harness does |
|---|---|
| `create(size, count)` | destroys the current pool (if any), constructs `PoolAllocator(size, count)` and returns its `blockSize()` |
| `allocate()` | calls `allocate()`; returns `-1` for `nullptr`, otherwise a handle for the block (`0`, `1`, `2`, ... in order of allocation) and fills the whole block (`blockSize()` bytes) with a pattern |
| `free(h)` | checks block `h` still holds its pattern, then calls `deallocate` on it |
| `freeNull()` | calls `deallocate(nullptr)` |
| `available()` | returns `available()` |
| `destroy()` | destroys the pool |
| `errors()` | the problems the harness saw, `[]` when everything is right: a misaligned block, overlapping blocks, a block whose contents changed while it was in use, a reuse order other than most recently freed first, heap allocation in `allocate` or `deallocate`, or heap memory the pool allocated and never released |

**Example**

```
create(24, 3)   -> 32       24 rounded up to a multiple of 16
allocate()      -> 0
allocate()      -> 1
available()     -> 1
free(0)
allocate()      -> 2        the block handle 0 had, reused
allocate()      -> 3
allocate()      -> -1       all three blocks are in use
destroy()
errors()        -> []
```

**Constraints**

- C++23 (GCC). `1 <= blockSize <= 4096`, `1 <= blockCount`, `blockSize · blockCount <= 2^22`.
- At most `20000` calls per test.
