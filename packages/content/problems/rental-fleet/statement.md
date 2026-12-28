A rental desk has a list of bookings. `rentals[i] = [pickup, dropoff]` means booking `i` needs a car from time `pickup` until time `dropoff`. A car dropped off at time `t` can go out again at time `t`.

Cars are numbered 1, 2, 3, … and are bought only when needed. Bookings are served in order of pickup time, and bookings with the same pickup time in the order they are listed. Each booking gets the **lowest-numbered car that is free** at its pickup time; if none is free, the desk buys the next car.

Return an array whose `i`-th entry is the number of the car that booking `i` gets. The largest number in it is the size of the fleet, and it is the smallest fleet that can serve every booking.

**Example**

```
rentals = [[1, 5], [2, 4], [4, 6], [5, 7]]
answer  = [1, 2, 2, 1]
```

Booking 0 takes car 1 and booking 1 needs a second car. Car 2 is back at time 4 for booking 2, and car 1 is back at time 5 for booking 3.

**Constraints**

- `1 <= rentals.length <= 10^5`
- `0 <= pickup < dropoff <= 10^9`
