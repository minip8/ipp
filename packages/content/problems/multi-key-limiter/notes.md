**Approaches**
- Expected: one queue of accepted times for each (property, value). First drop expired times and check every rule, and only then record the time under every rule. Each accepted time enters and leaves each queue once, so a call costs O(properties) amortised.
- A counter per fixed window is cheaper but wrong at the edges: up to twice the limit can pass around a boundary.

**How it is built up in an interview**
1. One global limit.
2. A limit per user.
3. Several properties, each with its own rule.

**Common wrong turns**
- Checking and recording in one loop: when the third rule rejects, the first two have already counted the request.
- One map for all properties, so that player 5 and device 5 share a queue.
- `>=` against `time - window`: a request exactly `window` seconds old no longer counts.
- Creating queues for rejected requests and never removing empty ones.

**Hint ladder**
1. What do you have to remember for a single property?
2. The request passes rule 1 and fails rule 2. What should rule 1 remember?
3. Split the work into two passes over the rules.

**Follow-ups**
- Memory: values that are never seen again. (Remove a queue when it empties; sweep with a queue of expiry times.)
- Many threads: which locks, and in which order, to keep the check and the recording together?
- `most` is 10^5: a ring buffer, or approximate counts with two fixed windows.
