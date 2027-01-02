**Approaches**
- Expected: two queues and a map. All reservations last equally long, so they end in the order in which they were made; all waits are equally long too. A first-in-first-out queue is enough for each, no heap. Before each call, bring the sale up to date: while the oldest reservation has ended at some time `T <= now`, take the tent back, drop the buyers who gave up before `T`, and reserve the tent for the next one **from `T` on**. At the end drop those who have given up by now.
- Each `join` enters each queue at most once, so the work is O(1) per call on average.
- A heap of events (end of a reservation, end of a wait) works as well, in O(log n). Then the order at equal times must be part of the key.

**Common wrong turns**
- Reserving a returned tent from the time of the next call instead of from the time it went back. Later deadlines are then wrong.
- Handling one change per call. After a long silence a tent may have passed through several hands.
- Removing all buyers whose patience has ended by now **before** giving out the tents. Some of them would have got one earlier.
- Entries that are out of date. A buyer leaves and joins again: the old entry in the queue must not count for the new place. Give every entry a number and compare it with the buyer's current one.
- A tent that goes back twice: once by `leave`, and again when its old reservation runs out.
- Searching the line to remove somebody from its middle.

**Hint ladder**
1. What can change between two calls, and at which times?
2. Which reservation ends first? Do you have to search for it?
3. A tent went back at time 10 and the next call comes at 50. Who has it, and since when?
4. A buyer leaves the middle of the line. Can their entry stay there without harm?

**Follow-ups**
- Now with a hundred real threads that block in `join`: which lock, which condition variable, and how does a waiting thread learn that the tent is its own? Why is a semaphore with a time limit not quite this (no order, and who takes back an unpaid tent)?
- How do you test that there are never more tents than at the start, and never fewer than none?
- Several servers: where does the stock live, and how does a buyer not pay for a tent that has just gone back?
- The payment itself takes seconds. What if it is confirmed after the deadline?
