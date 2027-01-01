**Approaches**
- Trying every walk, with waits, is exponential and never ends if there is no route.
- Expected: BFS over (row, column, parity of the minute). From a state there are up to three steps, each taking one minute: wait, or one of the two moves the parity allows. There are `2 * rows * cols` states, so O(rows * cols) time and space. The answer is the distance to the last room with either parity.
- Also good: one state per room, holding its earliest minute. Leaving through a door costs 1 minute if the parity fits and 2 if you have to wait first, so this is Dijkstra, or BFS with one bucket per minute.

**Why the BFS is right (ask for it)**
- What you can do next depends only on the room and on whether the minute is even or odd, so walks that meet in the same state have the same futures.
- Every step, a wait included, takes exactly one minute. BFS reaches states in order of their number of steps, which is the minute itself.

**Is the parity needed at all?**
Because you may wait, arriving earlier is never worse: whoever arrives at minute `t` can stand still until any later minute. So the earliest minute per room is enough, provided the cost of waiting is part of the step. Without waiting this is false and the parity must be in the state.

**Common wrong turns**
- One visited flag per room together with waiting as a step of its own: the wait leads to a room already visited, is thrown away, and the walk gets stuck.
- Finding the route with the fewest doors and adding the waits afterwards. In the example both routes use five doors, but one takes 7 minutes and the other 8.
- Allowing the wrong direction in minute 0.
- Returning only the distance for one parity of the last room.
- Forgetting that a single room gives 0.

**Hint ladder**
1. You are in some room. What else do you have to know to say where you can go next?
2. How many different situations are there in total?
3. What does each step cost, waiting included, and which search fits that?

**Follow-ups**
- No waiting allowed. (The same BFS without the wait step. You may now have to walk back and forth, and some open rooms can no longer be reached: in a single row you can never leave, as you must move up or down in minute 0.)
- The doors follow a repeating plan of `p` minutes. (State: room and minute modulo `p`.)
- Return the route. (Keep the previous state of each state and walk back.)
- Many questions with the same last room. (Search backwards once from it, over both parities.)
