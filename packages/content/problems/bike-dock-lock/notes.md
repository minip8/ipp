**Approaches**
- Expected: an enum of states, a table `(state, event) -> next` and a table `state -> (delay, next)`. One function `enter(state, time)` records the change. One function `advance(time)` runs at the start of every timed call: while the current state has a timeout and `entered + delay <= time`, enter the next state **at the deadline**. Each call costs O(1) apart from the changes it makes; at most three timeouts can follow one another.
- A `switch` per state is fine too and common in C. Ask how they would check that it matches the diagram.
- Ticking once per second is right but far too slow for gaps of 10^9.

**How it is built up in an interview**
1. Only the event table, as a pure function `next(state, event)`.
2. Ignored events.
3. Timeouts, with the time passed in, so that tests need no real clock.

**Common wrong turns**
- Entering the state after a timeout at the time of the call instead of at the deadline. Then the next timeout starts too late, and the history is wrong.
- Checking one timeout with `if` instead of `while`: after a long gap the dock can go `RELEASED`, `LOCKING`, `UNLOCKING`, `FAULT` in one call.
- Restarting the timer on an ignored event.
- Handling the event first and the timeout second when both fall at the same time.
- `tamper` in `FAULT` is ignored and must not add a line to the history.
- A flag per condition (`isLocked`, `isMoving`, `hasFault`) instead of one state, which allows combinations that are not in the diagram.

**Hint ladder**
1. What is the smallest set of things you have to remember between two calls?
2. Nothing happens between calls. What must you catch up on at the start of a call?
3. The bike was released at 52 and the next call comes at 90. Go through the changes one by one: at which time does each happen?

**Follow-ups**
- Can catching up ever loop forever? (Only if timeouts alone form a cycle. Here they end in `FAULT`, because `UNLOCKING` reaches `RELEASED` only by an event.)
- Actions, such as starting the motor or turning on a light. (Return them from the step, or run them on entering and leaving a state; keep the step function free of hardware.)
- Retry the bolt three times before `FAULT`. (Keep a counter next to the state, and decide when it is cleared.)
- How do you test it? (Every pair of state and event, listed or not; each timeout one second before, at and after its deadline.)
- Events come from an interrupt. (The handler only puts them in a queue; one loop runs the state machine.)
- A 32-bit millisecond clock wraps around after about 50 days. (Compare `now - entered >= delay` in unsigned arithmetic, not `now >= entered + delay`.)
