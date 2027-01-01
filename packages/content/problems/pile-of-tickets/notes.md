**Approaches**
- A plain stack with a scan for `most` and `takeMost`: O(n) per call. Good as a first version and as a test oracle.
- Expected, version 1: a doubly linked list for the pile, plus an ordered map from urgency to the list nodes that have it, oldest first. `takeMost` takes the last node of the largest key; `takeTop` removes the tail of the list, which is always the last node of its own key. O(log n) per change.
- Expected, version 2, handy in Python: give each ticket an increasing id. Keep a stack of `(urgency, id)`, a max-heap ordered by `(urgency, id)` and a set of removed ids. Before reading either end, throw away entries whose id was removed through the other one. Every ticket is pushed and popped once in each structure, so O(log n) amortised.

**Common wrong turns**
- The "maximum so far" trick of a min or max stack. It answers `most`, but once a ticket leaves the middle, the stored maximum of every ticket above it may be wrong.
- Popping down to the maximum into a second stack and pushing everything back: right, but O(n) per call when the maximum is deep.
- Lazy deletion by urgency instead of by id: with equal urgencies it is then unclear which ticket was removed.
- Ties: a heap of `(-urgency, id)` gives the **oldest** ticket. It has to be `(-urgency, -id)`.
- Cleaning only one of the two structures, or cleaning after a removal but not before a read, so that `top` shows a ticket that is gone.
- Leaving an empty list in the map: `most` then reports an urgency that no ticket has.

**Hint ladder**
1. Write it with a plain list first. Which two calls are slow?
2. Which structure gives you the largest value quickly? How does it learn that a ticket left through the top?
3. Either both structures point at the same node, or each ticket has an identity that both know.
4. Does a removed ticket have to leave both structures at once?

**Follow-ups**
- Can every operation be O(1)? No, not if urgencies can only be compared: adding n tickets and then calling `takeMost` n times sorts them, so `add` and `takeMost` together need at least log n on average. `top` and `most` can be O(1).
- What if urgencies are only 1 to 10? One stack of nodes per urgency makes everything O(1).
- How much memory can lazy deletion hold on to? Removed tickets stay in the other structure until they reach its end. Rebuild when more than half of the entries are dead.
- Change the urgency of a ticket that is in the pile.
- Two mechanics use the pile from two threads. Why is one lock around both structures the sensible start?
