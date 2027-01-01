**Approaches**
- Expected: one breadth-first search per vehicle over its own cells plus `H` and `L`. For one vehicle every move costs the same, so the fewest moves give both the fewest minutes and the lowest price. Compare the tuples `(moves * minutes, moves * cents, number)`. O(rows * columns) per vehicle.
- One search for all four also works: put the harbour in the queue once per vehicle and keep `(cell, vehicle)` as the state. A numbered cell belongs to one vehicle only, so only `H` and `L` need a mark per vehicle.
- Dijkstra with `(minutes, cents)` as the distance is correct but not needed: there is nothing to weigh up within one vehicle's trip.

**What a good candidate asks**
Can I change vehicles on the way? Who can enter the start and the destination? Does the last move count? What decides between equally fast vehicles?

**Common wrong turns**
- Letting the trip change vehicles, by searching over all open cells at once.
- One visited set for all vehicles that includes the hotel: the first vehicle to arrive blocks the others. With one queue, the first arrival has the fewest moves, which need not be the fewest minutes.
- Treating `H` or `L` as closed because it is not the vehicle's number.
- Comparing the price per move instead of the price of the trip. The trips have different lengths.
- Depth-first search that stops at the first way it finds: that way need not be the shortest.
- Writing `-1` for a vehicle that gets nowhere and then taking the minimum.
- Recursion: a winding path can be about 20,000 cells long.

**Hint ladder**
1. Suppose the vehicle is already chosen. What is left of the problem?
2. For one vehicle, can the fastest trip and the cheapest trip be different ones?
3. You have at most four candidates. What exactly do you compare?

**Follow-ups**
- All four searches together: how much work is it really? (O(rows * columns), not four times that. Each numbered cell is entered by one vehicle only; the harbour and the hotel are the only cells they share.)
- You may change vehicles, for a fixed number of minutes each time. (States `(cell, vehicle)` and Dijkstra, because moves now have different lengths.)
- Each cell has its own time. (Dijkstra per vehicle. Time and price can now disagree, so the distance is the pair, compared in order.)
- The fastest trip that costs at most `B` cents. (In the original problem: drop the vehicles that are too expensive. Their cheapest trip is also their fastest.)
- Return the route: store for each cell where you came from, and walk back from the hotel.
