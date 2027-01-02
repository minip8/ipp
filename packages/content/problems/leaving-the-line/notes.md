**What this is testing**
A known trick, so a correct answer alone says little. The value is in what the trick costs: which node really disappears, and why the last node is a problem in an ordinary list.

**Approach**
The node before cannot be changed, so the given node has to stay. Copy number and `next` of the following node into it and take the following node out. The end marker makes this work for the last person too: the given node becomes the new end marker, and the old marker is returned.

**Common wrong turns**
- Returning the given node. It is still part of the line.
- Setting `node.next` first and then copying the number from `node.next`, which is now a different node (or null).
- Treating the last person as impossible, or setting `node` to null. That only changes a local variable.
- Moving all numbers one place forward and dropping the last node: O(n), and it changes other nodes.

**Hint ladder**
1. Which node would have to change if this were a normal deletion? Can you get at it?
2. So the given node stays in the line. Which number should it have?
3. Which node is then left over?

**Follow-ups**
- There is no end marker and the person is the last one. What can one do? (Nothing in O(1): the node before must get `next = null`. Or mark the node as empty.)
- Somebody holds a pointer to the next person. What does it point to now? (To a node that has left the line. In C++ a use after free, if the node was freed.)
- The list also keeps a pointer to its end marker, so that joining takes O(1). When must it change? (When the returned node is that marker.)
- The numbers are large objects, or cannot be copied. What now? (Keep a pointer to the object in the node, or use a doubly linked list.)
- Several threads read the list while somebody leaves. Which intermediate states can they see?
