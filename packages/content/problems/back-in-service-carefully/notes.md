**What this is testing**
Reading a small concurrent program: first its states and transitions, then what several threads can do to it. Ask for an explanation of the transitions before any change.

**The faults**
| where | what is wrong | effect |
|---|---|---|
| `call` | the task runs while the lock is held | one slow call blocks all others, and `state()` if it takes the lock |
| `call` | nothing is recorded if the task throws | such failures never open the breaker; once `started` limits the trial calls, one that throws uses up its place for good, and the breaker may stay in `trial` for ever |
| `state` | changes from `open` to `trial` without the lock | two threads can both make that change; the second one sets `started` back to 0 after a trial call was let through, so that one call too many gets in and the first one's result is ignored |
| `_enter` | compares `passed` with `trials`, not `started` | no limit on the trial calls that run at the same time |
| `_leave` | a success does not reset `failures` | failures with successes between them open the breaker |
| `_leave` | `>` instead of `>=` | it takes one failure too many |

**What is right**
- `round`: every change of state starts a new one, and a result from an earlier round is dropped. The trial calls therefore need no marks of their own.
- The state changes from `open` to `trial` only when somebody asks. Nobody can tell the difference.
- `_switch` resets all counters, also those that the new state does not use.

**Approach**
Take the lock to decide, let go of it, run the task, take it again to record the result, also when the task throws. Both parts must each be one step under the lock: checking `started` and raising it, comparing `round` and counting.

**Common wrong turns**
- Removing the lock from `call` altogether, because tasks must overlap.
- A reentrant lock. It changes nothing for other threads.
- Counting a trial call when it ends. By then any number may have started.
- Catching the exception and returning `"failed"`: the caller should get it.
- Testing with sleeps. With a clock passed in, every transition can be tested exactly.

**Hint ladder**
1. Draw the three states. Which line makes each transition?
2. Which call can be slow, and what does this thread hold while it waits?
3. Two threads ask at the very moment at which the cool-down ends. Go through `_refresh` line by line for both.
4. Which ways are there to leave `call`, and is the result recorded on each of them?

**Follow-ups**
- A trial call never ends. What happens? (The breaker stays in `trial`. Give tasks a time limit, or let the trial end after some time.)
- An AI assistant suggests one atomic variable for each counter. Is that enough? (No: check and change belong together, and the state and the counters must fit together.)
- Why should a real clock here be a monotonic one? (The wall clock can be set back or forward.)
- Open at a failure rate, not after a number in a row. (Count both kinds in a sliding window, with a minimum number of calls.)
- Many servers have a breaker each. What changes if they share one? (Then the breaker itself can fail, and every call gets slower.)
