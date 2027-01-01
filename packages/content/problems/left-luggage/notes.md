**How to run it**
Interviewers often give only one sentence ("design the lockers in a station") and wait for questions. To practise that, have the candidate ask before they read the rules: which sizes there are, whether a small bag may use a large locker, who picks the locker, what makes a ticket invalid, what happens to a bag that nobody collects.

**Approaches**
- Scan all lockers on every `store`: fine as a first version, O(lockers) a call.
- Expected: one min-heap of free locker numbers for each size, looking from the bag's size upwards; a map from ticket to locker; a queue of tickets with their expiry times. All bags may stay equally long and time never goes back, so the queue is already in order of expiry. Each call first clears what has expired. O(sizes + log lockers) amortised.

**How it is built up in an interview**
1. Classes and the interface: locker, wall, ticket. Which one knows which rule?
2. The smallest free locker that fits, going up when a size is full.
3. One-time tickets.
4. Expiry, then two people at two terminals at once.

**Common wrong turns**
- Looking only at the bag's exact size.
- A plain list of free lockers for each size, which hands out the last one freed and not the lowest number.
- Checking expiry only in `collect`: an expired bag would then block its locker for `store`.
- Freeing a locker when an old ticket expires although that ticket was already used. The locker may hold another bag by then. Key the expiry by ticket, not by locker.
- Expiry one minute late: at `t + hold` the ticket no longer works.
- Using up a ticket number when no locker is found.

**Hint ladder**
1. What do you need to know to answer `store`? What for `collect`?
2. Which locker of one size do you want, and which structure hands it out?
3. Which ticket is the next one to expire?

**Follow-ups**
- Real tickets must be hard to guess. How do you create them and avoid repeats? (Random codes, checked against the live ones. Here they are numbered so that answers can be compared.)
- Each bag has its own holding time. (A heap by expiry in place of the queue.)
- Two terminals pick the same locker. (A lock for each size, or an atomic "take it if free" on the locker and another try if that fails.)
- Keep a collected bag's history, charge by the hour, and take lockers out of service.
