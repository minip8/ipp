**Approaches**
- Keep every failure and count the recent ones on each report: right, but O(failures) per report.
- Expected: a queue of failure times, the time of opening and whether a trial is under way. On a failure, drop the times that have left the window, add the new one and compare the size with `limit`. O(1) amortised.
- Late results: number the periods. Every opening and every closing starts a new period, each call remembers the period in which it was let through, and `finish` ignores a call from another one. The trial is then the only call of its period, so it needs no special check.

**How it is built up in an interview**
1. Closed and open with a plain failure count.
2. Failures only count within a window.
3. Half-open with one trial.
4. Calls that overlap: what does a result mean that arrives after the state has changed?

**Common wrong turns**
- Changing open to half-open only inside `start`, so `state` still says open after the cool-down. Derive it from the time.
- Counting the failures in a row: a success does not clear the window.
- Taking any result in the half-open state for the trial's result.
- A late failure extends the cool-down, or counts against a breaker that has since closed again.
- Keeping old failures when the breaker closes, so that one new failure opens it at once.
- `>=` in place of `>` at the edge of the window.

**Hint ladder**
1. Which events can change the state, and which change happens through time alone?
2. What do you have to remember about past failures to decide whether a new one is too many?
3. A call from before the breaker opened fails now. How can you tell that it is an old one?

**Follow-ups**
- Many threads: what has to happen under the lock? (The check and the claiming of the trial together, or a compare-and-set; never the remote call itself.)
- The trial never finishes, because its thread died. (A time limit on the trial, after which another may start.)
- Open on a failure rate rather than a count. (Successes in the window too, and a minimum number of calls.)
- Wrap a function, with a fallback while open. Which errors should count as failures?
- How would you test it with a real clock? (Inject the clock.) Which metrics would you export?
