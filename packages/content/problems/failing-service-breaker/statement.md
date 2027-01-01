A program calls a remote service that is sometimes down. Write the **circuit breaker** that sits in front of it: after too many failures it stops the calls for a while, then lets a single one through to see whether the service is back.

`Breaker(limit, window, cooldown)` starts out **closed**. Times are in seconds.

| state | new calls | how it ends |
|---|---|---|
| `closed` | all are let through | a failure is reported and it is at least the `limit`-th within the window: **open** |
| `open` | all are refused | `cooldown` seconds after it opened: **half-open** |
| `half-open` | the first is let through as the **trial**, the others are refused | the trial succeeds: **closed**; the trial fails: **open** again, for a new full `cooldown` |

- `start(time)` asks to make a call. It returns the call's id if the call is let through, and `0` if it is refused. Ids are `1, 2, 3, ...` in the order in which calls are let through.
- `finish(id, time, ok)` reports that a call ended at `time`, successfully or not.
- `state(time)` returns `"closed"`, `"open"` or `"half-open"`.

The exact rules:

- At time `t`, a failure reported at time `f` is within the window if `f > t - window`. One that is exactly `window` seconds old no longer counts. Successes do not cancel failures.
- A breaker that opened at time `t` is open before `t + cooldown` and half-open from `t + cooldown` on, even if nobody asks. It then stays half-open until the trial finishes.
- Calls can overlap, so a result can arrive late. If the breaker has **opened or closed since the call was let through**, its result is ignored.
- When the breaker closes again, it starts with no failures.

**Example**

```
Breaker(2, 10, 5)
start(0)            -> 1
start(1)            -> 2
start(1)            -> 3
finish(1, 2, false)
finish(2, 4, false)              second failure within 10 seconds: opens
start(8)            -> 0
state(9)            -> "half-open"
start(9)            -> 4         the trial
start(10)           -> 0
finish(3, 11, true)              let through before the breaker opened: ignored
state(11)           -> "half-open"
finish(4, 12, true)              closes
state(12)           -> "closed"
```

**Constraints**

- `1 <= limit <= 10^5`, `1 <= window, cooldown <= 10^9`
- `0 <= time <= 10^9`, never decreasing from one call to the next, whatever the method
- `finish` is called at most once for each id, and only with ids that `start` has returned
- At most `10^5` calls in total
