**Approaches**
- Expected layout: an aligned raw byte buffer for N elements inside the object (`alignas(T) unsigned char buf[N * sizeof(T)]`), a `T* data_` that points either at that buffer or at a heap block, `size_` and `cap_`. "On the heap" is then `cap_ > N` (or `data_ != buffer`); either works, but say which is the invariant.
- Everything that `std::vector` needs carries over: placement new into raw storage, explicit destructor calls, moving elements on reallocation (T is nothrow movable here, so `std::move` is right; in general `std::move_if_noexcept`), constructing the new element *before* relocating so `push_back(v[i])` works.
- The new part is the object's own address: while inline, `data_` points into `this`, so the compiler-generated copy and move would copy a pointer into the *other* object. Every constructor and assignment must set `data_` for its own object.
- Moving an inline vector cannot steal anything: it must move element by element into its own buffer, and the move constructor is then O(N), not O(1). Ask the candidate why, and why `noexcept` is still honest here (T's move is noexcept).

**Common wrong turns**
- Defaulted copy or move constructor: `data_` still points at the source's buffer (dangling once the source dies). The harness's `isInline` and the lifetime checks catch it.
- `T buf[N]` instead of raw storage: default-constructs N elements up front (and needs a default constructor, which `Tracked` does not have: a compile error).
- Freeing the inline buffer with `operator delete`, or forgetting to free the heap block on move assignment.
- Going back inline on `clear()` or `pop_back()` (not wanted: it would move elements back and forth and break the capacity rules).
- Swapping data pointers in a move without checking whether the source is inline.

**Hint ladder**
1. Where do the first N elements live, and how do you get storage for them without constructing any T?
2. What does `data_` point to in a fresh vector? And in a copy of it?
3. When you move from a vector that is still inline, what can and can't you steal?

**Follow-ups**
- Make N a default template argument chosen from `sizeof(T)` (e.g. fill 64 bytes), as LLVM does.
- `std::string`'s short-string optimisation: same idea, often reusing the capacity field's bytes.
- Exception safety if T's move constructor can throw (`move_if_noexcept`, the strong guarantee on push_back).
- Why `swap` of two inline small vectors is O(N) and can't be noexcept in general.
- When is a small vector *worse* than a plain vector? (Large `sizeof(T) · N` bloats every object, including on the heap inside other containers.)
