People wait in a line, each with a numbered ticket. The line is a singly linked list. Every person has a node with the number of the ticket, and `next` leads to the person behind. Behind the last person there is always one more node, the **end marker**: its number is `0` and its `next` is null. An empty line is just the end marker.

Somebody in the middle gives up. Write `leave(node)`. It gets the node of that person, and **nothing else**: not the front of the line, and not the node before.

- Afterwards, going along the line from the front gives the same numbers as before in the same order, without this person's, and ends with the end marker.
- Exactly one node object is then no longer part of the line. **Return that node.** The caller needs to know which one it is, because others may have kept a reference to it. Do not free it.
- No node other than the given one may change while it is part of the line: not its number and not its `next`.
- It takes O(1) time.

The person who leaves may also be the last one. `leave` is never called with the end marker.

**How the tests call it**

You write only `leave`. The tests build a line from `tickets` and use these operations:

- `leave(i)` walks to person `i`, counted from 0 at the front, and calls your function with that node. It returns the **position in the line**, before the call, of the node which you returned, or `-1` if it was not in the line. Then the numbers in that node are destroyed.
- `join(ticket)` adds a person at the end.
- `line()` returns all numbers from the front up to the end marker.

**Example**

```
tickets = [31, 32, 33]

line()     ->  [31, 32, 33, 0]
leave(2)   ->  3
line()     ->  [31, 32, 0]
join(34)
line()     ->  [31, 32, 34, 0]
```

**Constraints**

- at most 2000 people at the start and 500 operations
- `1 <= ticket <= 10^9`
