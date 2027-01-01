A dock for rental bikes holds a bike with a bolt that a small motor moves in and out. Write the controller of the dock from its state diagram. It starts in `EMPTY` at time 0.

**Events**

| state | event | next state |
|---|---|---|
| `EMPTY` | `insert` | `LOCKING` |
| `LOCKING` | `bolt_in` | `LOCKED` |
| `LOCKING` | `remove` | `EMPTY` |
| `LOCKED` | `unlock` | `UNLOCKING` |
| `LOCKED` | `remove` | `FAULT` |
| `UNLOCKING` | `bolt_out` | `RELEASED` |
| `UNLOCKING` | `remove` | `FAULT` |
| `RELEASED` | `remove` | `EMPTY` |
| `FAULT` | `reset` | `EMPTY` |
| any except `FAULT` | `tamper` | `FAULT` |

An event that the table does not list for the current state is **ignored**: nothing changes, and a running timeout goes on.

**Timeouts**

| state | after | next state | reason |
|---|---|---|---|
| `LOCKING` | `move` seconds | `UNLOCKING` | the bolt is stuck, so pull it back |
| `UNLOCKING` | `move` seconds | `FAULT` | it is stuck that way too |
| `RELEASED` | `grace` seconds | `LOCKING` | nobody took the bike |

A timeout counts from the moment the state was entered. If a state was entered at time `t` and is still the current state at `t + move` (or `t + grace`), the dock changes state at exactly that time, and the new state counts as entered then. An event that arrives at that same time is handled **after** the change.

**Methods**

- `DockLock(move, grace)` sets the two timeouts, in seconds.
- `handle(time, event)` handles an event at `time`. It returns `true` if the event changed the state and `false` if it was ignored.
- `state(time)` returns the state at `time`.
- `history()` returns every change of state up to the time of the latest call of `handle` or `state`, oldest first, each as the time, a space and the new state.

The dock has no clock of its own: it learns the time only from these calls, which can be far apart.

**Example**

```
DockLock(5, 30)
handle(10, "insert")    -> true
handle(12, "unlock")    -> false    ignored while LOCKING
handle(13, "bolt_in")   -> true
handle(50, "unlock")    -> true
handle(52, "bolt_out")  -> true
state(81)               -> "RELEASED"
state(90)               -> "UNLOCKING"
history()               -> ["10 LOCKING", "13 LOCKED", "50 UNLOCKING", "52 RELEASED", "82 LOCKING", "87 UNLOCKING"]
```

Nobody took the bike by 82, so the dock tried to lock it again, and at 87 it gave up on that.

**Constraints**

- `1 <= move, grace <= 10^9`
- `0 <= time <= 10^9`, never decreasing from one call to the next
- `event` is always one of the events in the table
- At most `10^5` calls of `handle` and `state` together, and at most 10 of `history`
