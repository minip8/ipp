A climbing gym gives its members fixed lockers, numbered `0` to `lockers - 1`. Every member has written down two lockers, and `wishes[i] = [a, b]` means that member `i` takes locker `a` or locker `b` but no other. A member who wants only one particular locker has written it down twice, so `a == b`.

A locker can go to **one** member at most, and some may stay unused.

Return `true` if all members can get one of the lockers they wrote down at the same time, and `false` otherwise.

**Example**

```
lockers = 5
wishes  = [[0, 1], [1, 2], [0, 2], [3, 4]]
answer  = true
```

For example, member 0 gets locker 0, member 1 locker 1, member 2 locker 2 and member 3 locker 3.

With one more member who wants `[2, 1]` the answer is `false`: four members would have to share lockers 0, 1 and 2.

**Constraints**

- `1 <= lockers <= 10^5`
- `1 <= wishes.length <= 10^5`
- `0 <= a, b < lockers`
- Several members can have written down the same two lockers
