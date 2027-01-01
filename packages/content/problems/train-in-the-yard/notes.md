**Approaches**
- Breadth-first search over the engine's cell alone: fast and wrong. Whether a cell is free depends on the way the engine came.
- Expected: breadth-first search where a state is the whole train, the ordered list of its cells. From a state there are at most three moves, since the cell behind the engine is taken. The first state with the engine on the goal gives the answer.
- Size: a train is a path that never crosses itself, so there are at most `cells * 4 * 3^(length - 2)` states, and in practice far fewer. This is exponential in the length, which is why the yard and the train are small.

**How it is built up in an interview**
1. Write the game itself: one step, a turn, growing after food, and losing on a wall or on oneself. A queue of cells plus a set of occupied cells makes a step O(1).
2. Write a computer player that reaches the food in the fewest moves. This problem is that second part.

**Common wrong turns**
- Marking engine cells as visited. The best route may cross the same cell twice while the cars clear the way.
- Treating the starting train as fixed walls: its cars move off one by one.
- The opposite: knowing when each starting car leaves, but forgetting that the train also blocks itself with the cells it has just entered.
- Forbidding the cell of the last car, or allowing the cell of any other car.
- Using an unordered set of cells as the state. The same cells in another order are another train.
- Changing one shared list of cells while the queue still refers to it.

**Hint ladder**
1. Try a position where the goal is close but the train is in the way. What does the best route look like?
2. Two routes bring the engine to the same cell after the same number of moves. Are they equally good?
3. What must you know about a position to decide every later move? Search over that.

**Follow-ups**
- Make a state small. (The engine's cell and two bits of direction per car fit in one integer; a move is a shift and a mask.)
- Return the moves too. (Keep the state each one came from.)
- A larger yard. (A* with the distance to the goal that ignores the train but respects walls: it never overestimates. The worst case stays exponential.)
- The train grows at the goal and a new goal appears. Is the shortest route still a good plan? (No: it can lead into a dead end. A common safe rule is to take a route only if the engine can still reach the last car afterwards.)
- Starting from length 1, a player that never loses on an empty board with an even number of cells and both sides at least 2. (Follow a closed loop through every cell.)
