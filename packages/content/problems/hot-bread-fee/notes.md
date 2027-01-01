**Approaches**
- A search from every home until it meets a bakery: O(homes * cells). Too slow with many homes and few bakeries.
- A search from every bakery, keeping the minimum per cell: O(bakeries * cells). Too slow with many bakeries.
- Expected: one breadth-first search that starts with **all** bakeries in the queue at distance 0. Each cell is reached first by its nearest bakery, so its first distance is final. Then every home is a lookup. O(cells + homes).

**Why one search is enough**
Add an imaginary depot joined to every bakery. A breadth-first search from the depot visits cells in order of distance from it, which is one more than the distance to the nearest bakery. Starting with all bakeries in the queue is that search after its first step.

**How it is built up in an interview**
1. The distance from every home to its nearest bakery.
2. The fee table, with the last entry used past its end. Keep it out of the search: store distances and turn them into fees at the end.
3. Many homes, some of them not valid positions.

**Common wrong turns**
- One search per home or per bakery.
- Marking a cell as visited when it leaves the queue, not when it enters: the same cell is queued many times.
- Looking up `fees[-1]` for an unreachable home. In Python this quietly gives the last fee.
- In Python, a negative row or column reads from the other end of the grid, so the bounds check has to come first.
- Taking the cheapest fee over all bakeries. The nearest bakery delivers, even when a longer walk would cost less.
- A recursive depth-first search: wrong distances, and up to 10^5 calls deep.

**Hint ladder**
1. How would you find the distance for one home? What is repeated when there are thousands?
2. Can you search from the other end?
3. What if all the bakeries were the same place?

**Follow-ups**
- A home may be inside a wall, with a door to any open neighbour. (1 + the smallest distance among its neighbours that were reached; still a lookup. Do not let the search itself walk through that wall.)
- Which bakery delivers? (Carry its number along in the queue. For ties, agree on a rule first: with the smallest number wanted, take the minimum over the neighbours that are one step closer.)
- Some cells are slower to cross. (Dijkstra, still starting from all bakeries.)
- A bakery opens. (Search outwards from the new one and go on only through cells whose distance gets smaller.) One closes: harder, since the cells it served have to be searched again from the border with the others.
