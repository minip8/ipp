**Approaches**
- A queue of `(sensor, value)` pairs that is searched on every push: right, but O(waiting).
- A queue of pairs plus a hash map from sensor to its entry, as in an LRU cache: O(1), but it hashes and allocates on every push.
- Expected: keep **order** and **values** apart. The queue holds sensor numbers only. `value[sensor]` holds the newest value and `waiting[sensor]` says whether the sensor is in the queue. A push to a waiting sensor writes one array cell and does not touch the queue.
- The queue is a ring of `sensors` places. A sensor is in it at most once, so it can never be full when a push needs a place. No growth, no overflow check.

**How it is built up in an interview**
1. String names and a hash map.
2. The names are known in advance: use an enum, so that arrays replace the map.
3. Values may be negative: a flag per sensor instead of `-1` or `INT_MIN` for "empty".
4. Constant time and no allocation: the ring.

**Common wrong turns**
- Treating some value as "empty".
- Not clearing the flag in `pop`: the sensor's next reading then replaces nothing and is lost.
- Moving a replaced reading to the back. Ask what goes wrong with that rule: a sensor that sends faster than the queue drains is never shown.
- Telling a full ring from an empty one by `head == tail` only. With every sensor waiting the two are equal; keep a count, or one spare place.
- `std::queue` in C++ or `collections.deque` in Python: correct, and fine as a first version, but both allocate as they go.

**Hint ladder**
1. What does a push to a waiting sensor have to change, and what stays the same?
2. Could the order be stored without the values?
3. How many entries can the order ever have?

**Follow-ups**
- One thread pushes and another pops. What can go wrong between taking the sensor number and reading its value? A push in between sees the flag still set, writes the value and returns `false`; the reader may then get the old value, in which case the new one is never shown, or half of each if a reading is larger than one atomic write. Start with one lock around each call, then discuss a lock or a version number per sensor.
- `cancel(sensor)` takes a waiting reading out. Only clearing the flag leaves a dead entry in the ring, and a new push would add a second one, so the ring could overflow. A doubly linked list stored in two arrays, `next[sensor]` and `previous[sensor]`, removes in O(1) without allocating.
- A reading has several fields. Does a newer one replace all of them? What if the reader needs the highest value since it last looked, and not only the newest?
- When is it wrong to drop old values at all? When each message is a change ("+3") and not a full state, or when every one must be recorded.
