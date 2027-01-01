**Approach**
- Reading: a small state machine that remembers whether a record is being read. `open` always starts afresh, so of several nested `open`s only the innermost counts, and no stack is needed.
- Scoring: moving the closing time past a busy hour lowers the regret by one, past a quiet hour raises it by one. So keep a running balance (+1 busy, -1 quiet) and remember the first `h` where it is highest. The regret itself is the number of busy hours minus the balance, and it is never needed.
- Both together read the log once, and each record needs four numbers of memory, not its hours.

**How it is built up in an interview**
1. The regret of one given closing time for a clean list of hours.
2. The best closing time.
3. The messy log, with unfinished records and stray words.
4. The log is a file too large for memory, and a record may run over several lines. A candidate who joined all lines into one string has to change here; the state machine only needs to keep its state between lines.

**Common wrong turns**
- Computing the regret from scratch for each `h`, which is quadratic. One record may have about 20,000 hours.
- Trying only `h` up to `n-1`. Staying open for all `n` hours is allowed.
- `>=` in place of `>` when a new best is found, which returns the latest of several equal closing times.
- A regular expression from `open` to the next `shut`: it has to refuse another `open` and every unknown word in between.
- Resetting the state at the end of each line.
- After a lost record, counting the following hours: everything up to the next `open` is ignored.

**Hint ladder**
1. How does the regret change when the kiosk closes one hour later?
2. Do you need the regret itself, or only where it is least?
3. Which words can change whether you are inside a record?
4. What must you remember when a line ends?

**Follow-ups**
- Words may be cut by the end of a chunk of the file: keep the unfinished last word and put it in front of the next chunk.
- Allow real nesting, where an outer record goes on after an inner one is complete: keep a stack of states.
- Report where and why each record was lost.
- Different costs for an idle hour and for a turned-away customer: change the two steps of the balance.
