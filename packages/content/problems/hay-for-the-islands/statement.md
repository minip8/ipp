Boats carry bales of hay to the islands. The program in the editor books orders on boats. One method is missing: **write `processOrder`**. The rest was never used in earnest and **does not follow the rules everywhere**. Review it, and repair what is wrong.

**The rules**

- `addBoat(number, departure, capacity)` adds a boat that leaves once, at that time, and takes up to `capacity` bales. Boats can be added in any order and at any moment.
- `processOrder(order, ready, latest, bales)` books an order.
  - It can go on any boat that leaves **at `ready` or later, and at `latest` or earlier**, and may be split over several boats.
  - Boats are filled in the order in which they leave; of boats that leave at the same time, the one with the lower number first. Each boat takes as much of the order as it has room for, before the next one is used.
  - **All or nothing:** if the whole order does not fit, it is refused, and nothing changes.
  - An order of 0 bales or fewer, or with `latest` before `ready`, is refused too.
  - The result is the list of `[boat, bales]` for the boats used, in the order in which they were filled, without boats that take nothing. For a refused order it is the empty list.
- `cancel(order)` takes an order off its boats, so that there is room for others. Other orders stay where they are. Returns `true`, or `false` if the order is not booked: it never was, was refused, or was cancelled before.
- `free(number)` returns how many more bales a boat can take.
- `orders(number)` returns the orders on a boat, lowest first.

**Example**

```
addBoat(1, 30, 10)
addBoat(2, 20, 5)
processOrder(7, 20, 30, 12)   -> [[2, 5], [1, 7]]
processOrder(8, 20, 30, 4)    -> []                 only 3 bales fit
free(1)                       -> 3
cancel(7)                     -> true
free(1)                       -> 10
```

**Constraints**

- At most 1,000 calls in a test
- Times are between 0 and `10^9`, capacities between 1 and `10^9`, `-10 <= bales <= 2 * 10^9`.
- Each boat number and each order number is used once. `free` and `orders` are only called for boats that exist.
