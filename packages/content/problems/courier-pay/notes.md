**Approaches**
- Minute by minute: simple and right, but times go up to 10^9.
- Expected: a sweep. Turn every order and busy range into changes at a time: active +1/-1, waiting +1/-1, busy on/off. Between two neighbouring times nothing changes, so the stretch earns `length * (waiting or active) * rate * (2 if busy)`. O((orders + ranges) log).

**How it is built up in an interview**
1. Only accept and deliver: overlapping orders add up.
2. Busy ranges pay double.
3. Waiting in the shop. Ask the candidate to say what should happen when two orders are being waited for at once (here: both earn).

**Common wrong turns**
- Computing each order's pay on its own: waiting for one order changes what the others earn.
- Splitting stretches at order events but not at the edges of busy ranges.
- `arrived == collected` is not a wait at all; +1 and -1 at the same time cancel only if all changes at one time are applied before the next stretch is paid.
- 32-bit overflow. The pay reaches about 2 * 10^15.
- Floating-point money: keep whole cents.

**Hint ladder**
1. What does the courier earn in one given minute?
2. At which times can that change?
3. What do you need to keep while walking through those times in order?

**Follow-ups**
- The input is a log of events, some missing or repeated, and orders can be cancelled. What do you check?
- A minimum pay per delivery.
- Serve it as an endpoint that fetches the orders from another service: errors, time-outs, tests.
