Implement `SmallVector<T, N>`, a growable array that keeps its first `N` elements **inside the object itself** (on the stack, for a local variable) and moves them to the heap only when it outgrows that buffer. Short vectors, the common case in hot code, then cost no heap allocation at all. (This is the "small-buffer optimisation" of `llvm::SmallVector` and `boost::container::small_vector`.)

As in `std::vector`, **storage and object lifetime are separate**: the inline buffer and any heap block are raw memory, and only the first `size()` slots hold constructed objects. `T` need not have a default constructor, and no `T` may ever be default-constructed, assigned to raw memory, or destroyed twice.

Do not use `std::vector`, `std::deque` or other containers inside your class. Define everything at global scope (no namespace). The tests use `N = 4`.

**Required interface**

```cpp
template <class T, std::size_t N>
class SmallVector {
public:
    SmallVector() noexcept;                    // empty, capacity N, inline, allocates nothing
    SmallVector(const SmallVector& other);
    SmallVector& operator=(const SmallVector& other);
    SmallVector(SmallVector&& other) noexcept;
    SmallVector& operator=(SmallVector&& other) noexcept;
    ~SmallVector();

    void push_back(const T& value);
    void push_back(T&& value);
    template <class... Args> T& emplace_back(Args&&... args);   // returns the new element
    void pop_back();                                            // never called when empty

    T& operator[](std::size_t i);              // i < size()
    const T& operator[](std::size_t i) const;
    T& at(std::size_t i);                      // throws std::out_of_range if i >= size()
    const T& at(std::size_t i) const;

    std::size_t size() const;
    std::size_t capacity() const;
    bool empty() const;
    void reserve(std::size_t n);
    void clear();

    T* begin();  T* end();                     // pointers to the first / one past the last element
    const T* begin() const;  const T* end() const;
};
```

**Behaviour**

- **Inline storage**: the object holds raw, suitably aligned storage for `N` elements (`alignas(T) unsigned char buf[N * sizeof(T)]`). A new `SmallVector` has capacity `N` and keeps its elements there.
- **Heap storage**: get raw memory with `::operator new(n * sizeof(T))` (or `std::allocator<T>`), not `malloc` and not `new T[n]`; build elements with placement new and end them with an explicit destructor call. The tests count your heap blocks.
- **Growth**: when an element is added to a full vector, the capacity **doubles** (4 -> 8 -> 16 ...) and the elements move to a new heap block. `reserve(n)` reallocates to exactly `n` if `n > capacity()` and does nothing otherwise. Nothing else changes the capacity except as listed below; `pop_back` and `clear` keep it (a vector that has moved to the heap stays there).
- **Reallocation** moves every existing element into the new storage exactly once (move construction), then destroys the old elements and frees the old heap block, if there was one.
- `push_back(v[i])` and `emplace_back` with arguments referring into the vector itself must work even when they trigger a reallocation.
- **Copy constructor**: copy-constructs each element. If `other.size() <= N` the copy is inline with capacity `N`; otherwise it allocates a heap block of capacity exactly `other.size()`.
- **Copy assignment**: afterwards the target holds copies of `other`'s elements; its old elements are destroyed or reused by copy assignment. Its capacity afterwards is up to you. `v = v` leaves `v` unchanged.
- **Move constructor**: if `other` is on the heap, take over its block without touching any element. If `other` is inline, its elements cannot be stolen: move-construct each one into the new vector's own buffer, then destroy `other`'s elements. Either way `other` is left empty, inline, with capacity `N`.
- **Move assignment**: destroy the target's own elements and free its heap block (if any), then proceed as the move constructor. `v = std::move(v)` leaves `v` unchanged.
- `pop_back`, `clear` and the destructor destroy each element exactly once; the destructor also frees the heap block, if any.

**Exact element operations.** Each operation performs only these operations on `T` and no others (no temporaries, no extra copies or moves):

| Operation | Operations on `T` |
|---|---|
| `push_back(const T&)` | one copy construction (plus the moves of a reallocation, if any) |
| `push_back(T&&)` | one move construction (plus reallocation moves) |
| `emplace_back(args...)` | one construction from `std::forward<Args>(args)...` (plus reallocation moves) |
| reallocation (growth or `reserve`) | one move construction per existing element, then one destruction per old element |
| copy constructor | one copy construction per element of `other` |
| copy assignment | one copy (construction or assignment) per element of `other`, no moves; destroys the target's surplus elements |
| move constructor / move assignment from a heap vector | none (move assignment destroys the target's old elements) |
| move constructor / move assignment from an inline vector | one move construction and one destruction per element of `other` (plus, for assignment, destroying the target's old elements) |

**How the tests work**

You write only `SmallVector`. Each test is a list of calls such as the ones in the example below. The calls are functions of our test harness, which runs your class and reports what it did. The **expected output** of a call is the value it should return; a call shown without one returns nothing.

The harness has **four slots** (`0`..`3`), each either empty or holding one `SmallVector<Tracked, 4>`. `Tracked` holds an integer `value`, has **no default constructor**, a counted copy constructor and copy assignment, and a counted `noexcept` move constructor and move assignment (a moved-from `Tracked` has value `-1`). The harness knows the address of every live `Tracked`, so it notices an element that was never constructed or is destroyed twice. Each test call performs one C++ operation:

| Test call | What the harness does |
|---|---|
| `create(s)` | `slots[s].emplace()` (any `SmallVector` already in slot `s` is destroyed first) |
| `pushCopy(s, v)` | `Tracked t(v); slots[s]->push_back(t);` |
| `pushMove(s, v)` | `Tracked t(v); slots[s]->push_back(std::move(t));` |
| `emplace(s, v)` | `slots[s]->emplace_back(v, Label{})` (constructs `Tracked(int, Label&&)`; `Label{}` is an rvalue that must arrive as one); returns the returned element's value |
| `pushOwn(s, i)` | `slots[s]->push_back((*slots[s])[i])` |
| `pop(s)` | `slots[s]->pop_back()` |
| `get(s, i)` | `(*slots[s])[i].value` |
| `at(s, i)` | `slots[s]->at(i).value`, or `-1` if it throws `std::out_of_range` (`i` may be negative: it is converted to `std::size_t`) |
| `size(s)`, `capacity(s)` | `slots[s]->size()`, `slots[s]->capacity()` |
| `isInline(s)` | whether `slots[s]->begin()` points inside the `SmallVector` object itself |
| `reserve(s, n)`, `clear(s)` | `slots[s]->reserve(n)`, `slots[s]->clear()` |
| `contents(s)` | the values of all elements, read by iterating from `begin()` to `end()` |
| `copyConstruct(a, b)` | `slots[b].emplace(*slots[a])` (`a != b`) |
| `copyAssign(a, b)` | `*slots[b] = *slots[a]` (`a` may equal `b`) |
| `moveConstruct(a, b)` | `slots[b].emplace(std::move(*slots[a]))` (`a != b`) |
| `moveAssign(a, b)` | `*slots[b] = std::move(*slots[a])` (`a` may equal `b`) |
| `destroy(s)`, `destroyAll()` | destroy the `SmallVector` in slot `s` / in every slot, in slot order |
| `alive()` | the number of `Tracked` objects currently alive |
| `copies()`, `moves()` | the number of `Tracked` copies (constructions + assignments) and moves so far in this test |
| `heapBlocks()` | heap blocks allocated by your code and not yet freed |
| `errors()` | problems the harness detected (an element destroyed twice, assigned to raw memory, copied from a dead object, an rvalue not forwarded, storage freed twice); `[]` when everything is correct |

A value of `-2` from `get`, `at` or `contents` means the element read is not alive; `-3` means an element was copied or moved from an object that was not alive. Most tests end with `destroyAll()`, `alive()` and `heapBlocks()` (both expected `0`) and `errors()` (expected `[]`).

**Example**

```
create(0)
capacity(0)     -> 4
isInline(0)     -> true
pushMove(0, 10)
pushMove(0, 11)
pushMove(0, 12)
pushMove(0, 13)          4 elements: still inline
heapBlocks()    -> 0
pushMove(0, 14)          capacity 4 -> 8: 10..13 move to a heap block
capacity(0)     -> 8
isInline(0)     -> false
heapBlocks()    -> 1
moves()         -> 9     5 pushes + 4 relocations
moveConstruct(0, 1)      slot 1 takes the heap block; no element moves
moves()         -> 9
isInline(0)     -> true  slot 0 is empty again, capacity 4
```

**Constraints**

- C++23 (GCC). At most `2500` calls per test; vectors hold at most a few thousand elements.
