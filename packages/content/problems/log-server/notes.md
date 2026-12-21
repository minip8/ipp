**Approaches**
- Expected: a FIFO queue (deque) of `(timestamp, id)`. On `recordLog`, append, then pop from the front every entry with `timestamp <= T - 3600` (the new entry's timestamp is T). Both queries then read the queue: the count is its length; the logs are its last `min(m, len)` ids. `recordLog` is amortised O(1), `getLogCount` O(1), `getLogs` O(m).
- Since timestamps never decrease, expiry is always from the front, which is why a queue is enough (no heap or tree).
- Memory: the queue holds every log of the last hour, which a burst can make large even when m is small. The count still needs every unexpired timestamp, but storing `(timestamp, how many)` runs bounds it by the number of distinct timestamps; the last m ids can live in a separate ring buffer.

**Common wrong turns**
- Off-by-one at the boundary: a log exactly 3600 seconds old has expired (`> T - 3600`).
- Evicting on queries with the wrong clock (there is none but the latest timestamp).
- Returning the oldest m logs instead of the most recent m, or returning them newest first.
- Scanning every log ever recorded on each query: O(total) per call.

**Hint ladder**
1. When a new log arrives, which old logs can never matter again?
2. In what order do logs expire, given timestamps never decrease?
3. Keep the unexpired logs in a queue; what does each query read from it?

**Follow-ups**
- Timestamps may arrive slightly out of order (within a known bound): what breaks, and how do you fix it (a small reorder buffer, or a heap)?
- Many log sources, each with its own window, or a sliding window of arbitrary length per query.
- Persist the logs and answer the same queries after a restart; or distribute the server.
