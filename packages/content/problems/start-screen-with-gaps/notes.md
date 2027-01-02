**What this is testing**
Turning loose wishes ("it should survive failures") into exact rules, and then code in which retries, time limits and the screen do not get mixed up. Ask first which data is required and what the app should show without the rest.

**Approaches**
- Expected: one helper that looks up several services at once. It keeps the running tries by ticket, each with its service, its number and its deadline. It waits for the next reply, at most until the earliest deadline. Then it handles the reply or the tries that are over. `startScreen` calls it for `member`, then for `card` and `pool`, and builds the screen from the three results.
- With real calls: a future or a thread for each service with the same retry loop inside. Then each loop is simple, but the clock is real and the tests are slow.

**How it is built up in an interview**
1. All services work.
2. An optional service fails: show a placeholder. Why are `none` and `unavailable` different for the user?
3. Retries: which failures deserve them, and which do not?
4. Time limits, then both optional lookups at the same time.

**Common wrong turns**
- Asking `card` and then `pool`: the waiting times add up.
- One deadline for both services. When `card` is tried again, the deadline of `pool` must not move.
- Taking a late reply for the answer to the current try. The ticket tells them apart. A late failure must not use up a try either.
- Asking for `card` and `pool` although `member` ended with a `404` or a third failure.
- Trying again after a `404`.
- Returning the fields as they came, with `token` and `door`.
- Sending the next try for both services when only one has failed.

**Hint ladder**
1. Write it for a world without failures. Which lookups depend on each other?
2. What does a lookup need to hand back so that the screen can tell `none` from `unavailable`?
3. Two tries are running. How long may you wait in `receive`?
4. A reply comes in. How do you know which try it belongs to, and whether that try still counts?

**Follow-ups**
- A limit for the whole screen, for example 500 ms: at that time, answer with what is there. Which limit should a retry get near the end?
- Retries "at once" make a broken service worse. Waiting times that grow, with chance in them; a breaker that stops asking for a while.
- Cache the optional parts. For how long, and why never the failures?
- Is it safe to send the same request twice? For lookups yes; what about a payment?
- What would you log and count, so that you notice that `pool` fails for everybody?
