Give the three methods one at a time. Before the third, ask the candidate what "caught" should mean and whether the fox may wait, then settle on the rules in the statement.

**Approaches**

- `steps`: breadth-first search from `start`.
- `onTheWay`: listing every shortest route is exponential (a chain of diamonds doubles the number of routes each time). Expected: search from both ends. Gate `g` is on a shortest route exactly when `dist(start, g) + dist(g, home) = dist(start, home)`.
- `safe`, the usual first answer: search from the hen, the fox and home. A gate is fine for the hen if it is on a shortest route and she gets there strictly before the fox could. Then search again from the hen through such gates only, and see if she reaches home. This is right, and O(n + tracks).
- `safe`, the short answer: the hen is safe exactly when `dist(hen, home) < dist(fox, home)`. One search from home gives both.

**Why one comparison is enough**

- If the fox can be at home no later than the hen, it goes there and waits, and every route of hers fails.
- If the fox can catch her anywhere, it can be at home no later than she is. Once it is at her gate, or at the gate she is walking to, it can follow the rest of her route. So if the fox is strictly farther from home, no route of hers can fail.
- Walking towards each other on one track adds nothing: the fox was at the next gate of her route before her, so the strict comparison at that gate already fails.

Accept the longer solution, then ask for an example where two shortest routes differ in safety. There is none, and looking for one leads to the short answer.

**Common wrong turns**

- Following one parent per gate back from home. That gives the gates of one shortest route, not of all.
- `<=` in place of `<`: arriving at the same minute is caught.
- A gate that the fox cannot reach has distance -1. Compared as a plain number, it makes the fox look very near.
- Checking only the gates and never saying why the case on a track is covered.
- Simulating pairs of positions of hen and fox: up to 10^8 states.

**Hint ladder**

1. One search from `start` tells you how far each gate is. What do you still need to know to tell if a gate is on a shortest route?
2. When can the fox be at a gate by the time the hen gets there?
3. Suppose the fox catches her halfway. Where could it be at the minute she would have been home?
4. If you were the fox, where would you wait?

**Follow-ups**

- The hen may take longer routes, or change her mind when she sees the fox move. Nothing changes: a fox that can get home in time still waits there, and a fox that cannot never catches her on a shortest route.
- The fox must walk every minute. The answer is still the same: it can fill time by walking a track there and back, two minutes at a time. So it can be at home either as she arrives or one minute earlier, and then it meets her on the last track.
- The fox may not enter `home`. Now the routes do differ. Search from the fox with `home` taken out of the farm, then use the longer solution, without the comparison at `home` itself. If the hen may also react to the fox, it becomes a game on pairs of positions.
- Several foxes: compare with the nearest one to home.
- Tracks take different times: the same comparison, with Dijkstra's algorithm.
