**Approaches**
- One list of all bookings, scanned on every call: right, and a fine first version. Each search looks at every booking.
- A set of taken nights per room: simple, but a stay can be 10^9 nights long.
- Expected: per room an ordered map from `arrive` to `leave`, plus a hash map from booking number to `[room, arrive, leave]`. The stays in a room never overlap, so the last one that starts before the new `leave` also ends last among those. The room is free exactly when there is no such stay or it ends by the new `arrive`. `book` and `cancel` take O(log bookings), `freeRooms` O(rooms * log bookings).

**Agree on first**
- Is the day of departure free for the next guest? (Here: yes, so stays are half-open ranges.)
- Does the guest choose the room, or only a kind of room? (Here: the room.)
- What does a second cancellation return? (Here: `false`, and nothing changes.)

**Common wrong turns**
- `<=` where `<` belongs, so back-to-back stays clash. Two stays overlap exactly when each starts before the other ends.
- Checking only whether the new `arrive` or `leave` falls inside an old stay: a new stay that surrounds an old one is missed.
- Looking only at the stay that starts before the new `arrive`, and not at one that starts during the new stay.
- Cancelling in the hash map but leaving the nights taken, or the other way round.
- Using up a booking number on a refused booking, or taking the number from the size of the map, which repeats numbers after a cancellation.

**Hint ladder**
1. Write down when two stays in the same room clash.
2. The stays in one room are disjoint. If you keep them in order, how many of them can matter for a new one?
3. What does `cancel` need to know to find the stay in its room quickly?

**Follow-ups**
- *Many threads in one process.* One lock around everything is right and a good start. Then one lock per room: `book` must check and insert under the same hold of that lock. The map of bookings and the next number are shared by all rooms and need their own protection. If a call holds both kinds of lock, always take them in the same order.
- *A guest searches, thinks for a minute and then books.* The search result may be out of date, so `book` has to check again, as it does here. A short hold on the room that runs out by itself is the alternative; ask what happens when it expires during payment.
- *The client sends the same `book` twice after a time-out.* The client adds a key of its own to the request, and the inn returns the first result for a key it has seen.
- *Guests ask for a kind of room, not a number.* Giving out rooms on the day of arrival only needs a count per kind and night. Fixing the room at booking time can refuse a long stay although enough rooms of that kind are free each night.
- *The program restarts.* Write each booking and cancellation to a log before answering, and replay it at the start.
