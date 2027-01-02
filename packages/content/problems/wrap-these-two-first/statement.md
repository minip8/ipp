A flower shop has a list of orders, and each will be fetched by a courier. The bouquets whose couriers arrive first have to be wrapped first. When a courier arrives is known only to another service, which is slow.

Implement `firstTwo(orders, atOnce, arrival)`. It returns the ids of the **two** orders whose couriers arrive first, the earlier one first.

- `orders` holds the order ids, all different.
- `arrival(order)` asks the service and returns the number of minutes until the courier of that order arrives. The call blocks until the service has answered. If the service cannot tell, `arrival` throws an exception.
- Orders whose lookup failed come after all others.
- In a tie, also between two failed ones, the order that is earlier in `orders` comes first.
- If there are fewer than two orders, return all of them.

The lookups have to run **at the same time**, in several threads:

- Look up every order exactly once.
- Never have more than `atOnce` calls of `arrival` running at the same time.
- Use all of these places: while there are orders that nobody has started to look up, `atOnce` calls should be running. When one call ends, the next one starts, even if another call takes very long.

You may use the threads and thread pools of the standard library. `arrival` can be called from any thread. Do not have more than 16 threads at a time: the machine that runs the tests does not allow many more.

**How the tests call it**

You write only `firstTwo`. The tests give you an `arrival` that waits for real, and they report what they saw. `minutes[i]` is the answer for `orders[i]`, and `-1` means that this lookup fails.

- `firstTwo(orders, minutes, atOnce)` returns two lists: your answer, and then the number of lookups and the largest number of them that ran at the same time.
- `withSlowLookup(orders, minutes, atOnce, slow)`: the lookup of `orders[slow]` ends only when all others have ended. Returns your answer, and how many lookups had ended before that one. If nothing happens for a long time, the slow lookup gives up waiting and ends.

**Example**

```
orders  = [31, 8, 54, 12]
minutes = [9, -1, 4, 9]
atOnce  = 2
result  = [[54, 31], [4, 2]]
```

The courier for 54 arrives first. 31 and 12 are tied, and 31 is earlier in the list. There were 4 lookups, 2 at a time.

**Constraints**

- `0 <= orders.length <= 1000`, `1 <= order id <= 10^9`
- `1 <= atOnce <= 8`, and at least 2 in `withSlowLookup`
- `0 <= arrival <= 10^6`
