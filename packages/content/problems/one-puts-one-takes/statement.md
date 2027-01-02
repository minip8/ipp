Two threads are connected by a queue of fixed size. One thread only puts items in, the other only takes them out. Write this queue without a lock, as a class template `SpscRing<T>` at global scope.

```cpp
template <class T>
class SpscRing {
public:
    explicit SpscRing(std::size_t capacity);
    ~SpscRing();
    SpscRing(const SpscRing&) = delete;
    SpscRing& operator=(const SpscRing&) = delete;

    bool tryPush(T&& item);      // called by the first thread only
    std::optional<T> tryPop();   // called by the second thread only
};
```

- `tryPush(item)` moves the item to the back and returns `true`. If the queue holds `capacity` items, it returns `false`, and the caller's item is **untouched**.
- `tryPop()` takes the item at the front out and returns it. If the queue is empty, it returns an empty `optional`.
- Neither of them waits, and both may run at the same time.
- Exactly `capacity` items fit, for every capacity from 1 on.

**The items**

`T` can be moved, but perhaps not copied, and may have no default constructor.

- The queue gets all its memory in the constructor. `tryPush` and `tryPop` never allocate any.
- After `tryPop`, nothing of the item stays alive in the queue: what was moved from is destroyed at once.
- The destructor destroys the items that are still there.

Use `std::atomic`, and choose the memory order of each access yourself. The tests cannot prove that your choice is right, so be ready to explain it.

**How the tests call it**

You write only `SpscRing`. The tests have an item type with a number in it, which can only be moved and which counts how many of its objects exist.

| operation | what it does |
|---|---|
| `push(item)` | calls `tryPush` and returns the answer |
| `pop()` | calls `tryPop` and returns the number in the item, or `-1` if there was none |
| `refused(item)` | calls `tryPush` on a full queue and returns the number that the caller's item holds afterwards, or `-1` if it holds none any more |
| `alive()` | the number of items that exist inside the queue |
| `allocations()` | how often `tryPush` and `tryPop` have allocated memory so far |
| `destroy()` | destroys the queue and returns how many items still exist |
| `transfer(items)` | makes a new queue of the same size. One thread pushes `items` numbered items and another pops them, and each tries again when it gets nowhere. Returns how many items arrived at the right place, and how many exist after the queue has been destroyed |

**Example**

```
SpscRing(2)
push(5)     -> true
push(6)     -> true
refused(7)  -> 7
pop()       -> 5
alive()     -> 1
push(7)     -> true
destroy()   -> 0
```

**Constraints**

- C++23 (GCC), `1 <= capacity <= 1000`
- at most 20,000 items in one test
