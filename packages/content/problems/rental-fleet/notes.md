**Approaches**
- Naive: for each booking scan the cars for a free one. O(n * cars), quadratic when many bookings overlap.
- Expected: process bookings by pickup time with two heaps: cars out, keyed by (dropoff, car), and free car numbers. Before serving a booking move every car with `dropoff <= pickup` to the free heap, then take the smallest free number or buy a car. O(n log n).
- The fleet size alone is the largest overlap (sweep line or one heap of dropoff times). Ask for that first if the candidate needs a way in.

**Common wrong turns**
- One heap keyed by dropoff only: it hands out the earliest-returned car, not the lowest-numbered.
- Returning only one car per booking to the free heap; several may have come back since the last pickup.
- `dropoff < pickup` instead of `<=`.
- Writing answers in sorted order instead of the original order.

**Hint ladder**
1. In what order do you want to look at the bookings?
2. At a pickup, which cars do you need to know about, and what do you need to know about them?
3. Keep the cars that are out ordered by when they come back, and the free ones ordered by number.

**Follow-ups**
- Why is this greedy optimal in the number of cars? (A new car is bought only when all others are out at that moment, so that many bookings overlap.)
- Each car needs an hour of cleaning. Two sizes of car, where a large one can serve a small booking.
- Bookings arrive one at a time and must be answered at once.
