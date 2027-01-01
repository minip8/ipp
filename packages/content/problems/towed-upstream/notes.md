**Approaches**
- Trying every route is exponential.
- Expected: every channel becomes two directed edges, `up -> down` with cost 0 and `down -> up` with cost `fee`. All costs are at least 0, so Dijkstra gives the answer in O((n + m) log m) for `m` channels.
- Bellman-Ford is right but O(n * m), about 10^9 steps at the limits.

**How it is built up in an interview**
1. Every fee is 1: how few channels must be taken against the water? Costs are only 0 and 1, so 0-1 BFS with a deque works in O(n + m): put a stage reached for free at the front and one reached for 1 at the back.
2. Any fees: the deque no longer keeps the stages in order of cost, so use a heap.

**Common wrong turns**
- Plain BFS: it finds the fewest channels, not the lowest cost.
- Marking a stage as finished when it is first seen rather than when it is taken from the heap. A cheaper way may still turn up.
- Putting only the two stages of a channel in a map from pair to fee: parallel channels overwrite each other.
- 32-bit totals. A trip can cost up to about 3 * 10^13.
- Leaving out the check for outdated heap entries: still right, but a stage is expanded again for each of them.

**Hint ladder**
1. What can you do at each end of one channel, and what does it cost?
2. Draw that as a graph in which every edge has one direction and one cost.
3. Some costs are 0 and none is negative. Which algorithms does that allow?

**Follow-ups**
- A grid with obstacles where steps down and right are free and steps up and left cost 1. (0-1 BFS straight on the cells, without building the edges.)
- Instead of being towed, you pay once to turn a channel around for good. Does the answer change? (No. A cheapest trip never has to visit a stage twice, so it uses each channel at most once.)
- Return the trip itself. (Remember for each stage where its best cost came from.)
- You may be towed at most `k` times. (State: stage and number of tows so far.)
- Many starts and one goal. (One Dijkstra from the goal with every edge turned around.)
