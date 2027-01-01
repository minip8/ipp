**Approach**
1. Only `A`, `B` and the springs matter. Run a BFS from `A` and from each spring in which springs are reached but not walked through. This gives the **legs**: the fewest steps between two of these places without a stop in between.
2. The fewest stops follow from the fewest legs that lead from `A` to `B`. Call that number of legs `L`.
3. Among the routes of exactly `L` legs, find the smallest possible longest leg: in `L` rounds, `best[v] = min over u of max(best[u], leg(u, v))`. This is the bottle.
4. Drop the legs longer than the bottle and find the fewest steps with `L` legs, in rounds again with a sum instead of a maximum.

With `k` springs this costs O(k * cells) for the legs and O(k^3) for the rounds. In the reported version there were at most 8 springs and a 10 by 10 grid, so trying every order of springs was enough. Here it is not.

**Another way**
- For a fixed bottle, a search over (cell, water left) finds the fewest stops and then the fewest steps. A larger bottle never needs more stops, so the smallest bottle with the fewest stops can be found by binary search. It is right, but there are up to 900 * 900 states per search.

**Common wrong turns**
- Keeping one best `(stops, bottle, steps)` per spring. A route to a spring with a smaller longest leg but more steps looks better there. If a longer leg follows later, that advantage is gone and the extra steps remain. This is why the bottle has to be settled before the steps are counted.
- Letting the BFS walk through springs, so that stops are not counted.
- Minimising the bottle first. That can add stops.
- Counting only springs where the hiker needs water. Entering a spring is always a stop, so a detour around it can be the better route.

**Hint ladder**
1. Which cells of the map matter for the decision, and what do you need to know about each pair of them?
2. Look at one goal at a time. How do you find the fewest stops?
3. With the number of stops known, can you find the smallest bottle without looking at steps?
4. Two routes reach the same spring with (longest leg 3, 9 steps) and (longest leg 5, 6 steps). Which one do you keep if the next leg has 7 steps?

**Follow-ups**
- Return the route as well. (Keep the previous place per round and the BFS parents per leg.)
- The bottle is given, and the fewest steps are wanted. (Drop the legs that are too long, then run Dijkstra over the remaining legs.)
- Ground of different difficulty costs one to nine cups. (The legs come from Dijkstra instead of BFS. The rest stays the same, with bottle and steps measured in cups.)
- Filling up takes time and the total time is what counts. (Then stops are a cost per visit instead of the first goal.)
