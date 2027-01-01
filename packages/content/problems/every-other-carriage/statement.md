A train is stored as a **doubly linked list** of carriages. The carriages are numbered `0` to `n - 1` by their place in memory, which has nothing to do with their place in the train. `head` is the first carriage. `next[i]` is the carriage behind carriage `i`, and `prev[i]` is the one in front of it. Both are `-1` where there is none. Every carriage is in the train exactly once.

Count the **positions** in the train from the front, starting at 0. Regroup the train so that the carriages at even positions (0, 2, 4, ...) come first and the carriages at odd positions (1, 3, 5, ...) follow. Within each group the carriages keep their order.

Change the links in `next` and `prev`, and return the two lists as `[next, prev]`. The first carriage stays the first one. If there are no carriages, `head` is `-1` and the answer is `[[], []]`.

Use only a fixed amount of extra memory: no copy of the list and no recursion. The tests cannot check this, but an interviewer will.

**Example**

```
next = [5, 2, 4, 1, 0, -1]
prev = [4, 3, 1, -1, 2, 0]
head = 3

before:  3 -> 1 -> 2 -> 4 -> 0 -> 5
after:   3 -> 2 -> 0 -> 1 -> 4 -> 5

answer = [[1, 4, 0, 2, 5, -1],
          [2, 0, 3, -1, 1, 4]]
```

Carriages 3, 2 and 0 are at positions 0, 2 and 4. Carriages 1, 4 and 5 are at positions 1, 3 and 5.

**Constraints**

- `0 <= n <= 10^5`, where `n` is the length of `next` and of `prev`
- `next` and `prev` describe the same train.
