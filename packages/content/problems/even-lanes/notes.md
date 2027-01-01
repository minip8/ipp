**Approaches**
- Look at all lanes on every call: simple, O(lanes) per call, too slow for many lanes and many calls.
- Expected: because the lanes are even after every call, only **two** loads exist: `low = total / lanes` and, for `total % lanes` of them, `low + 1`. Keep the lanes of each load in an ordered set or a heap. `enter` takes the smallest lane of load `low`. `leave` from a lane of load `low + 1` needs no move. `leave` from a lane of load `low` needs one exactly if some lane has `low + 1`. O(log lanes) per call.
- Inside a lane: the swimmers in order of arrival, with removal from the middle and from the end. A linked list and a map from swimmer to list node, or a hash map that keeps the order of insertion.
- With heaps, old entries stay behind. An entry of the heap for load `x` counts only if the lane has load `x` now; others are thrown away when they reach the top.

If any lane of the right load may be chosen, as in the reported version, two plain sets that swap roles give O(1). The fixed choice of lane and swimmer is here so that every test has one answer.

**Why one move is enough**
Before the call all loads are `low` or `low + 1`. Only if a lane of load `low` loses a swimmer while another has `low + 1` is the difference two. Moving one swimmer between these two lanes makes both `low`. With no move the rule would be broken, so one is the minimum.

**Common wrong turns**
- Moving somebody after every departure, or sharing everybody out again.
- Comparing the lane that was left only with the average: with loads 1, 1, 1 a departure to 0, 1, 1 is fine.
- Forgetting to update the lane of the moved swimmer, or leaving them in the list of the old lane.
- A second `enter` that counts the swimmer twice; a `leave` of a stranger that fails or changes a count.
- Keeping the swimmers of a lane in an array and searching it: with few lanes each departure costs O(swimmers).

**Hint ladder**
1. Which loads can the lanes have between two calls?
2. In which cases does a departure break the rule? Try loads 2, 2, 1 and a departure from each lane.
3. What do you have to find quickly for `enter`, and what for `leave`?
4. How does a lane pass from one group to the other?

**Follow-ups**
- A lane is closed: its swimmers are sent to the emptiest lanes one after the other, and nobody else has to move. A lane is opened: move swimmers to it, each from a fullest lane, until it has `total / lanes` of them, counted with the new lane.
- Swimmers count differently, such as sessions of different weight. A difference of one can no longer be promised, and the best split is a hard problem (it contains number partitioning). Ask for a looser promise, for example that a new session goes to the least loaded server.
- Moving a session has a price, such as a lost cache. Allow a larger difference before anything moves.
- Several threads call it: one lock is enough at first, since every call is short. What may another thread see during a move?
