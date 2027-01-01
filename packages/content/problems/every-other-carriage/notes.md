**Approaches**
- Write the carriages to an array in train order, reorder it and set all links again. O(n) time and O(n) extra memory. A fair start.
- Walk along and move each carriage at an odd position to the end of the train. With a pointer to the last carriage and a count of how many to move, this is O(n) time and O(1) memory too. Without the pointer, finding the end each time makes it O(n^2).
- Expected: unzip. Keep the last carriage of the even chain, the last one of the odd chain and the first one of the odd chain. Hang the next carriage on the even chain, the one after it on the odd chain, and so on. At the end, join the first odd carriage to the last even one. O(n) time, O(1) memory.

**Why nothing gets lost**
Before each round, everything behind the last odd carriage is still linked as in the old train. The next even carriage is `next[odd]`, and the next odd one is `next` of that. Read both before changing a link that leads to them.

**The ends**
- The last carriage of the odd chain must get `next = -1`. With an odd number of carriages it used to point to the last even carriage, and leaving that link makes a cycle.
- The link between the chains needs both directions: `next[last even] = first odd` and `prev[first odd] = last even`. The old `prev` of the first odd carriage was the head.
- With no carriages or only one, there is no odd chain and nothing to join.

**Common wrong turns**
- Fixing `next` everywhere and forgetting `prev`, so the train is right from the front and wrong from the back. Ask the candidate to walk their result backwards.
- Testing whether the carriage's number is even instead of its position.
- Swapping the data of the carriages instead of the links. Other code may hold pointers to the carriages.
- Reading `next[next[i]]` without checking that `next[i]` exists.

**Hint ladder**
1. Draw five carriages and the result. Which links change?
2. If you had two separate trains, one of each group, how would you finish?
3. Can you build both while walking along the old train once? What must you remember?
4. What does the last carriage of each group point to?

**Follow-ups**
- The odd positions first. Build the same two chains and join them the other way round; now the head changes, unless there is only one carriage.
- Only a singly linked list. The same walk works, with fewer links to set.
- Every third carriage: positions 0, 3, 6, ..., then 1, 4, ..., then 2, 5, .... Keep a first and a last carriage for each of the k chains: O(n) time, O(k) memory.
- Undo it. The second half starts at position `(n + 1) / 2`, rounded down; from there, take carriages from the two halves in turn.
- Write a check for a doubly linked list: `prev[next[i]] == i` wherever `next[i]` exists, the head has no `prev`, and the walk from the head reaches all `n` carriages.
