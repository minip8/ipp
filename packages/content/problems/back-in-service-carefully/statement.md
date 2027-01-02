A weather app asks a remote service for its forecasts. A `Breaker` stands in front of the service: when calls keep failing it stops them for a while, and then lets a few through to see whether the service is back. Many threads share one breaker.

The code in the editor is a first version, and it is **not right yet**. Find out where it breaks the rules below, and repair it.

**The rules**

`call(task)` runs `task`, which returns whether the service answered. The result is `"done"` if it did, `"failed"` if it did not, and `"refused"` if the breaker did not let the call through; then the task is not run. `state()` returns the state, which is one of three:

| state | calls | how it ends |
|---|---|---|
| `closed` | all are let through | `failLimit` calls in a row have failed, in the order in which they ended: **open** |
| `open` | all are refused | `coolDown` seconds after it opened, whether or not anybody asks: **trial** |
| `trial` | the first `trials` calls are let through, all others are refused | all `trials` calls have succeeded: **closed**. One has failed: **open** again, for another `coolDown` seconds |

- A task can throw an exception. That counts as a failure, and the caller of `call` gets the exception.
- If the state has changed since a call was let through, its result changes nothing.
- A breaker that closes starts to count failures from 0.
- `call` and `state` can be used by any number of threads at the same time. Tasks are slow, so they must be able to run **at the same time**, and `state()` must not have to wait for one.
- `clock()` returns the time in seconds. It never goes back. It is the only source of time.

**How the tests call it**

Time stands still until the test moves it.

- `setTime(time)` sets the clock, and `state()` asks the breaker.
- `run(outcomes)` makes calls one after another, one for each letter: the task succeeds (`S`), fails (`F`) or throws (`X`). Returns the results, with `"raised"` for an exception.
- `begin(id)` makes a call on a new thread. Returns `"running"` once its task runs, or `"refused"`. `end(id, outcome)` ends that task and returns the result of the call. If nothing happens for a second, the answer is `"stuck"`, also for all later ones, and the tasks that run are ended.
- `rush(threads)`: many threads make a call at the same moment, and every task that is let through succeeds. Returns how many tasks ran, and how many of them at the same time.
- `askWhileStarting()`: one thread asks for the state, and while it waits for the clock, others make `trials + 1` calls. Returns the state that the first one got, and then `"running"` or `"refused"` for each call. All tasks succeed in the end.

**Constraints**

- `1 <= failLimit <= 100`, `1 <= trials <= 10`, `1 <= coolDown <= 10^6`, `0 <= time <= 10^9`
- At most 12 threads at the same time
