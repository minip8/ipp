An inn keeps its reservations in the memory of one program, without a database. Its rooms are numbered `1` to `rooms`, and days are plain numbers. Write the class that holds the reservations.

A stay goes from day `arrive` to day `leave`. The guest sleeps in the room on the nights of `arrive`, `arrive + 1`, …, `leave - 1` and is gone by the time new guests come in on day `leave`, so the next stay in the room can start on that day.

- `Inn(rooms)` starts without bookings.
- `freeRooms(arrive, leave)` returns the numbers of all rooms that are free on **every** night of the stay, in increasing order.
- `book(room, arrive, leave)` books the room and returns the number of the booking. Bookings are numbered 1, 2, 3, … in the order in which they are made. If the room is taken on any night of the stay, `book` returns `0`, changes nothing and uses up no number.
- `lookUp(booking)` returns `[room, arrive, leave]`, or an empty list if there is no such booking or it was cancelled.
- `cancel(booking)` cancels a booking, which frees its nights, and returns `true`. If there is no such booking or it was cancelled before, it returns `false` and changes nothing. The number of a cancelled booking is never used again.

**Example**

```
Inn(3)
book(2, 10, 14)     -> 1
book(2, 14, 16)     -> 2          the first guest leaves on day 14
book(2, 13, 15)     -> 0          nights 13 and 14 are both taken
freeRooms(12, 15)   -> [1, 3]
cancel(1)           -> true
cancel(1)           -> false
freeRooms(10, 14)   -> [1, 2, 3]
lookUp(1)           -> []
lookUp(2)           -> [2, 14, 16]
```

**Constraints**

- `1 <= rooms <= 100`, `1 <= room <= rooms`
- `0 <= arrive < leave <= 10^9`
- `0 <= booking <= 10^9`
- At most `10^4` calls
