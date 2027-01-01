**Approaches**
- Try all orders of the acts: factorial.
- Expected: a topological sort. Each pair of neighbours in a list is an edge; pairs further apart follow from those. Count the incoming edges of every act, put the acts with none into a min-heap, and repeatedly take the smallest and release its successors. If some acts are never released, the lists contradict each other. O(N log N) for N entries.
- `isOnly`: there is exactly one order if the heap never holds more than one act when you take from it, and all acts come out. One line in the loop: `if len(ready) > 1: only = False`.
- Another test for `isOnly`: every two neighbours in the result must be joined by an edge. If two are not, they can be swapped.
- Scanning all acts for the smallest free one at each step is O(V^2), too slow for many short lists.

**How it is built up in an interview**
1. Two lists: is there an order at all? Return any.
2. When is it the only one? Ask for the line that checks it.
3. The smallest order: a heap in place of the queue.

**Common wrong turns**
- Adding an edge for every pair of a list instead of neighbours only: quadratic for one long list.
- Losing acts that have no edge, such as those on a list of one.
- The same pair on two lists: count it twice and release it twice, or store it once. Mixing the two leaves acts stuck or lets them out early.
- Checking the heap only at the start. The choice can appear later.
- Returning a partial order when there is a cycle, or `true` from `isOnly`. In `[[1, 2, 3], [3, 2]]` act 1 comes out before the rest gets stuck.
- Merging like two sorted arrays, by comparing the heads. A head may have to wait because of something further down another list.
- Arrays indexed by act number: numbers go up to 10^9.

**Hint ladder**
1. Which acts could be first?
2. Once the first act is fixed, what has changed for the others?
3. What does each list say about two acts next to each other?
4. At which moment do you have a choice?

**Follow-ups**
- Only two lists, and only yes or no: compare the acts that are on both. An order exists exactly if they come in the same order on both lists. O(n) with a hash map.
- Does that work for three lists, pair by pair? No: `[1, 2]`, `[2, 3]` and `[3, 1]` agree in pairs and still form a cycle.
- Tell the user which lists contradict each other: find a cycle among the acts that were never released, and name the list behind each edge.
- Count the running orders. Hard in general (#P-complete), but possible for about 20 acts with a DP over subsets.
- One stagehand may be wrong. Which list can be left out so that an order exists?
