**What this tests**
Whether the candidate sees that time adds no extra dimension here. The code is a plain breadth-first search with one more condition; the interesting part is the argument why that is enough.

**Approaches**
- States `(cell, minute)`: right, but far too many.
- Expected: breadth-first search from `S`. Step into a neighbour only if it is not a rock, was not reached before and has `height > minute + 1`. O(rows * cols).

**Why it works**
A cell is dry until its height and under water ever after. So whoever gets to a cell earlier can do everything that a later arrival can: take the same route from there and be in each of its cells earlier. Only the earliest arrival at each cell matters, and staying in place never helps. Breadth-first search reaches cells in the order of arrival.

**Common wrong turns**
- Finding a shortest route first and looking at the water afterwards. A longer route may be the only dry one, as in the example.
- Comparing with the minute of leaving instead of the minute of arriving, or using `>=`.
- Forgetting to check `S` at minute 0, or the gate on arrival.
- Dijkstra by height, as in problems where you wait for the water to rise. Here every step takes one minute, and a queue is enough.
- Marking a cell as reached when it leaves the queue instead of when it enters: cells are queued several times.
- Recursion by depth: wrong order, and too deep for a large grid.

**Hint ladder**
1. Forget the water. How do you find the earliest minute for each cell?
2. At the moment you step into a cell, what do you have to check?
3. Can it ever be better to get to the same cell later?

**Follow-ups**
- Return the route: store for each cell where it was reached from, and walk back from the gate.
- How long can you wait at `S` before you have to go? If it works with a delay of `d`, it works with every shorter one, so binary search on `d` with one search each.
- The water does not follow heights but spreads from some cells to their neighbours, one step per minute. A first search from all these cells at once gives the minute at which each cell gets wet; use it as the height.
- Deep mud takes more than one minute to cross. Dijkstra on the arrival time; the argument above still holds.
- The water also goes down again. Now waiting can help, and an early arrival at a cell may be worth less than a late one, because you may not be able to stay there. Keep one state per cell and dry period, with the earliest arrival in it.
