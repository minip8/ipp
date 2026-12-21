Implement a stack of integers with a fixed capacity and one extra operation that adds a value to many elements at once.

- `IncrementStack(maxSize)` creates an empty stack that holds at most `maxSize` elements.
- `push(x)` puts `x` on top of the stack, or does nothing if the stack already holds `maxSize` elements.
- `pop()` removes the top element and returns it, or returns `-1` if the stack is empty.
- `increment(k, val)` adds `val` to each of the **bottom** `k` elements (to every element if fewer than `k` are on the stack).

**Every operation must run in O(1) time**, however large `k` is.

**Example**

```
IncrementStack(3)
push(1), push(2)
pop()            -> 2
push(2), push(3), push(4)     the stack is full: 4 is ignored
increment(5, 100)             all three: [101, 102, 103]
increment(2, 100)             the bottom two: [201, 202, 103]
pop()            -> 103
pop()            -> 202
pop()            -> 201
pop()            -> -1
```

**Constraints**

- `1 <= maxSize <= 10^5`, `1 <= k <= 10^5`
- `0 <= x, val <= 10^9`
- At most `3 · 10^4` calls in total
