**Approaches**
- Expected: FIFO means every accepted request's finish time is known the moment it is accepted: `finish = max(arrival, finish of the previously accepted request) + duration`. Keep a queue of the finish times of the requests still in the system (one in service plus those waiting). On each arrival at time t, pop finish times `<= t` from the front; then the queue length is the number in the system, so the server is idle when it is empty and `len - 1` requests are waiting otherwise. O(n) time, O(min(n, capacity)) space.
- An event-by-event simulation (advance a clock, start the next request when one finishes) also works and is what many candidates write first; it is fine if it is O(n) or O(n log n) overall.

**Common wrong turns**
- Counting the request in service as waiting (off by one against `capacity`).
- Tie at time t: a request finishing at t must leave first, so pop with `<=`, not `<`.
- Computing a dropped request's finish time into the chain (it must not move the "previous finish").
- `capacity = 0`: a request is accepted only if the server is idle.
- Overflow: finish times can exceed 2^31 (arrivals up to 10^9 plus up to 10^11 of queued work); use 64-bit.

**Hint ladder**
1. When a request is accepted, can you already say when it will finish?
2. What do you need to know at an arrival to decide accept or drop?
3. Keep the finish times of the requests still in the system in order; which ones can you forget at time t?

**Follow-ups**
- k identical servers instead of one (min-heap of server free times; the waiting room rule is the same).
- Priorities: a waiting request with higher priority jumps ahead. (A heap replaces the queue; finish times are no longer known on arrival.)
- Report the average waiting time, or the moment the room is first full.
