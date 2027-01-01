A small board has a single hardware alarm. It can be set to one moment, and when that moment comes it raises an interrupt. The programs on the board want many timers at once. Write the service in between.

To keep it testable, the service never reads a clock: the current tick is passed in as `now`.

- `start(now, id, delay, period)` starts timer `id`. It is due at `now + delay`. If `period` is `0`, it goes off once. Otherwise it is due again `period` ticks after each moment it was due, until it is cancelled. If timer `id` is already running, the old one is replaced.
- `cancel(id)` stops timer `id`. It returns `true` if the timer was running and `false` if not. A timer that has gone off for the last time is no longer running.
- `alarm()` returns the moment the hardware has to be set to: the earliest tick at which a running timer is due, or `-1` if no timer is running.
- `interrupt(now)` handles an interrupt. Every timer due **at or before** `now` goes off. It returns the ids in the order in which they go off: by the moment they were due, and for the same moment the smaller id first.

The interrupt can be late, because the processor may have been busy. A repeating timer that was due several times by then goes off once for **each** of those moments, in its place in the order. The interrupt can also come when nothing is due; then the list is empty.

**Example**

```
start(0, 7, 50, 0)      timer 7 is due at 50
start(10, 3, 20, 15)    timer 3 is due at 30, 45, 60, ...
alarm()         -> 30
interrupt(30)   -> [3]
alarm()         -> 45
interrupt(61)   -> [3, 7, 3]    due at 45, 50 and 60
alarm()         -> 75           not 76: the late interrupt does not shift the timer
cancel(7)       -> false        it has already gone off
cancel(3)       -> true
alarm()         -> -1
```

**Constraints**

- `0 <= now <= 10^9`, and `now` never decreases from one call to the next
- `1 <= id <= 10^9`, `1 <= delay <= 10^9`, `0 <= period <= 10^9`
- At most `10^5` calls, and at most `10^5` ids are returned in total
