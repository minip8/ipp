**How it is built up in an interview.** Candidates report a small project with tests and an AI assistant beside the editor. The maze solver in it is broken and then grows in stages. This problem is the last stage; to follow the round, give the rules one at a time.
1. Floor and walls only. The given search runs for ever because it does not remember visited cells.
2. Turnstiles.
3. Keycards and doors.

With an assistant the candidate still has to read what it writes, say why it is right, and choose the tests.

**Approaches**
- Expected: breadth-first search over **(cell, set of keycards held)**, with the set as a 6-bit number. At most `900 * 64 = 57,600` states with up to four steps each. The first time `X` is reached is the answer.
- Also right: try every order of fetching the keycards, with a plain search for each leg. Up to 720 full orders, so it needs remembered legs, and it is longer to write. `gen_tests.py` uses it as the check.

**Common wrong turns**
- Remembering only visited cells. The guard then cannot walk back after fetching a keycard. Sample 1 and `["a...S.AX"]` both catch this, and a generated solution often has this mistake. Ask for a test where the keycard lies away from the exit.
- Clearing the visited cells whenever a keycard is picked up. One shared set that is cleared mixes paths with different keycards.
- Checking a turnstile on the way in but not on the way out, or the other way round.
- Depth-first search: it finds a path, not a shortest one.
- Marking a state as visited when it leaves the queue instead of when it enters: right, but the same state can be queued several times.
- Treating a keycard as used up by a door, or requiring all keycards.

**Hint ladder**
1. Without doors, why is it never useful to visit a cell twice?
2. When is it useful to come back to a cell? What has changed since the last visit?
3. What must two visits have in common before the second is pointless?
4. How many different situations can there be?

**Follow-ups**
- Print the route on the plan. Remember the previous state of each state and walk back from the exit. Draw only on `.` cells, so that `S`, `X`, turnstiles, keycards and doors stay visible. A route can use a cell twice, so one picture may not show the order: print one picture per keycard, or a list of steps.
- Pairs of teleporters: entering one puts the guard on the other. Decide whether the jump costs a step and whether it is forced. If the jump is free, its two ends are a single state or the queue needs a 0-1 search.
- A limit on the number of steps, with cells that refill it. What is left becomes part of the state.
- 26 kinds of keycard. `2^26` sets are too many for a table. Keep visited states in a hash set, and ignore keycards that have no door on the plan.
- Steps that cost different amounts: the same states with Dijkstra's algorithm.
