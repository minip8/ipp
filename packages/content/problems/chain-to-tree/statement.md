A small device keeps its records in a **singly linked list**, sorted by key from small to large. Looking up a key means walking the list, so the records are to be linked as a **balanced binary search tree** instead.

The records are numbered `0` to `n - 1` by their place in memory, which has nothing to do with their order in the list. `head` is the first record of the list, and `next[i]` is the record after record `i`, or `-1` if `i` is the last one. Every record is in the list exactly once. The keys themselves are not given, because their order is all that matters.

Build the tree with these two rules:

- **Search order:** everything in the left subtree of a record comes before it in the list, and everything in its right subtree comes after it.
- **Balance:** for every record, the left subtree holds either as many records as the right subtree, or exactly **one more**.

There is exactly one such tree. Return it as two lists `[left, right]`, where `left[i]` and `right[i]` are the left and right child of record `i`, or `-1` if there is none.

If there are no records, `head` is `-1` and the answer is `[[], []]`.

**Example**

```
next = [3, 0, -1, 2], head = 1        the list is 1 -> 0 -> 3 -> 2

        3
       / \
      0   2
     /
    1

answer = [[1, -1, -1, 0], [-1, -1, -1, 2]]
```

Record 3 is the root, with two records on its left and one on its right.

**Constraints**

- `0 <= n <= 10^5`, where `n` is the length of `next`
- The list has no cycle and reaches every record.
