**Approaches**
- Minute by minute, looking at every house each time: right, but slow for a long chain of houses.
- Expected: a simulation of events. The only event needed is "house `h` looks for its next call at minute `t`". It walks on in its sorted list, past everyone who is warned at or before `t`. If it finds somebody, the call ends at `t + 4`; then the house looks again, and the called house starts to look too, unless an earlier or equal call to it is already on its way. If it finds nobody, the house is ready at `t + 15`. Every house keeps its place in its list, so one warning costs O(houses + connections), plus sorting.
- The events can sit in a heap. As all calls take the same time, new events are never earlier than those already waiting, so a plain queue is enough, as in a breadth-first search.

Why one warning time per house is enough: events are handled in order of time, so the first call to start towards a house is also the first to end. A later call never makes the warning earlier.

**Common wrong turns**
- Plain breadth-first search or Dijkstra with fixed edge lengths. When a house is reached depends on how many calls its neighbour makes first, and on whom others have warned in the meantime.
- Marking a house as warned when the call to it **starts**. Others would skip it and get ready too early. In the example, either 2 or 7 would be ready at minute 19.
- Dropping the second of two calls to the same house when the first one ends.
- Starting a house twice because two calls reach it.
- Ties: calls that end at minute `t` must count before anybody chooses at minute `t`.
- Using up the network in `warn`, so that the next `warn` starts with warned houses.
- Checking for "same house" before "unknown house", or storing a connection in one direction only.

**Hint ladder**
1. Play the example on paper. At which minutes does anybody decide anything?
2. What must a house know at that minute to choose whom to call?
3. Two houses call the same one. What does each of them know, and when?
4. In which order do you have to handle the decisions?

**Follow-ups**
- Every connection has its own call time. (Now a heap is needed, and a call that starts later can end earlier, so the warning time of a house may still go down. A house may start only when its warning time comes, not when the first call to it is made.)
- Houses may choose whom to call first. Which order warns everybody soonest? (In a tree: call first the neighbour whose own part takes longest. In general graphs the problem is hard.)
- A house does not pick up. How often does one try again, and when?
- Which one house should be told first so that the last one is ready as early as possible?
