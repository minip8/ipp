**Approaches**
- A map from id to rectangle, and `covers` looks at every tarp. Simple, and it makes `place` and `remove` constant, but every query costs O(tarps). It is the right start, and it is fast enough to pass the tests here: ask for the constant query before accepting it as final.
- Expected: the same map, plus a count for every square. Laying a tarp adds 1 to its squares and taking it away subtracts 1, so `covers` is one lookup. A change costs the area of the tarp, at most 2500 squares.
- Undo: for every step, keep a list of `(id, rectangle before or nothing)`. To undo, put each listed id back to what it was, through the same function that `place` and `remove` use. This costs no more than the step did, while a copy of the plan per step costs O(tarps) each time.

**How it is built up in an interview**
1. Add rectangles and count how many cover a point.
2. Write tests: edges and corners, empty rectangles, one inside another.
3. An id that is used again replaces the old rectangle; removal.
4. Make removal or queries constant. Ask which calls are frequent: with the map alone removal is constant, with the counts queries are.
5. Removal of several ids at once, and undo that takes back the whole batch.

**Common wrong turns**
- Counting the right and lower edge as covered.
- Replacing a tarp without subtracting the old one from the counts.
- Recording a `place` that replaced a tarp as "remove the id" for the undo: the old rectangle is lost.
- One undo entry per removed id instead of one per call.
- Listing an id twice in `remove` and subtracting it twice.
- Pushing an empty step for a `remove` that found nothing: the next `undo` then seems to do nothing.
- Skipping tarps without area altogether: then `place` and `remove` return the wrong thing for them later.

**Hint ladder**
1. Forget undo. What do you need to know about a tarp when its id comes again?
2. Queries are far more frequent than changes. What could you work out during a change so that a query has nothing left to do?
3. What is the least you have to write down about a step to take it back?

**Follow-ups**
- Return the ids over a square. (Keep a set of ids per square instead of a count; the time is then the length of the answer and the memory is the sum of the areas.)
- Far more changes than queries, or a huge grid. (For a huge grid with few tarps, scan the map. In between, a two-dimensional Fenwick tree over the corner differences makes both changes and queries O(log width * log height).)
- Redo. (When undoing, write down what was there just before it in the same way and push that on a second stack; any new step clears that stack.)
- Heavy reading from many threads. (A lock for readers and writers, or a grid that is never changed: a writer builds a new version and swaps the pointer. Either way, a reader must not see half a batch.)
- Limit the memory for undo. (Keep the last k steps in a deque and drop the oldest.)
