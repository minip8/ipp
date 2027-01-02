**What this is testing**
How the candidate works with an interface that says almost nothing. Before you show the exact rules, give only the signatures of `start`, `isDone` and `join`, and see what the candidate asks: Which calls block? When does the work begin? What comes back for a box that does not exist? Can `join` be called twice?

**Approaches**
- One box at a time, `start` then `join`: right total, far too slow.
- Start everything, then join everything: the best time, but it breaks the limit.
- Expected: for each archive, keep the list of open requests and the next box. Walk over all archives: collect what is done, fill the free places, and if anything is still open, wait one minute and look again. About (minutes) x (open requests) calls of `isDone`.
- With real threads: `clerks` workers per archive, which take box numbers from a queue and call `start` and `join`. Here the clock is simulated and there is only one thread, so that does not fit.

**Common wrong turns**
- Groups of `clerks` boxes: start them, join all, start the next ones. One slow box holds up all free places. Joining the oldest request first has the same fault.
- Finishing one archive before the next one.
- Asking `isDone()` in a loop without `wait`: the clock stands still.
- Adding `-1` for a missing box.
- A 32-bit total: 50 archives with 100 boxes of 10^8 pages.
- Waiting one more minute after the last box, or before a free place is filled.

**Hint ladder**
1. Which of the three calls can take time? What could you do meanwhile?
2. All places of archive 0 are taken. Which request will be done first? How do you find out without getting stuck in `join`?
3. What do you have to remember for each archive between two looks?

**Follow-ups**
- One archive never answers. `join` has no time limit, so what can you do? Ask `isDone` until a deadline, then give up and say which boxes are not in the total.
- Asking every minute wastes calls, asking rarely wastes time. What would you change in the interface? A callback, or "wait for any of these".
- How do you test your function without the real archives? This is what the simulated clock is for.
- A failed request could be tried again. Which errors deserve that?
- The boxes are not listed in advance, but arrive one by one.
