A railway station has a wall of lockers for luggage. Each locker holds one bag, and a bag fits into any locker of its own size or larger. Sizes are whole numbers from 1 (smallest) to 10.

- `LuggageLockers(sizes, hold)` sets up the wall: locker `i` has size `sizes[i]`, and all lockers are free. A bag may stay for `hold` minutes.
- `store(time, size)` puts a bag of the given size into a free locker and returns `[locker, ticket]`. It takes the **smallest** free locker that the bag fits into, and among lockers of that size the one with the lowest number. Tickets are numbered 1, 2, 3, ... in the order in which they are issued. If no free locker is large enough, it returns an empty list and uses up no ticket number.
- `collect(time, ticket)` hands back the bag stored under `ticket`, frees its locker and returns the number of that locker. A ticket works **once**. It returns `-1` and changes nothing if the ticket was never issued, was already used or has expired.

A ticket issued at time `t` **expires** at `t + hold`. It still works at every time before that, but not at `t + hold` itself. At that moment the staff take the bag away, so the locker is free again for any call made at `t + hold` or later.

**Example**

```
LuggageLockers([3, 1, 3], 60)
store(0, 2)      -> [0, 1]   size 2 needs a locker of size 3; number 0 is the lowest
store(5, 1)      -> [1, 2]   locker 1 is the smallest that fits
store(10, 1)     -> [2, 3]   the locker of size 1 is taken, so the bag gets a larger one
store(12, 1)     -> []       no locker is free
collect(20, 2)   -> 1
collect(21, 2)   -> -1       ticket 2 has been used
store(60, 3)     -> [0, 4]   ticket 1 has just expired, which freed locker 0
collect(60, 1)   -> -1       ticket 1 has expired
collect(69, 3)   -> 2        ticket 3 works until 70
```

**Constraints**

- `1 <= sizes.length <= 10^5`, `1 <= sizes[i], size <= 10`
- `1 <= hold <= 10^9`
- `0 <= time <= 10^9`, never decreasing from one call to the next
- `1 <= ticket <= 10^9`
- At most `10^5` calls
