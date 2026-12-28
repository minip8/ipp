The teams of a film studio buy hours on a render farm. Hours that one team no longer needs go to other teams before new ones are bought. Every hour keeps the price it was first bought at.

A team holds its hours in **lots** `[hours, price]`, ordered by when the team got them. Build `RenderHours(teams)` for teams `0` to `teams - 1`, who hold nothing at first:

- `request(id, team, hours)` records a request and returns `true`. If `id` was used by any earlier request, it does nothing and returns `false`.
- `giveBack(team, hours)` records that the team will give back hours and returns `true`. If the team does not hold that many hours, not counting those it has already promised to give back, it does nothing and returns `false`.
- `settle(price)` carries out everything recorded since the last settlement:
  1. The returns are handled in the order they were recorded. Each takes hours from the team's **oldest** lots first and puts them at the end of a queue. If only part of a lot is needed, the lot is split and the rest stays where it is.
  2. The requests are handled in the order they were recorded. Each takes hours from the front of the queue, again splitting a lot if needed. If the queue runs out, the missing hours are bought as one new lot at `price`. Everything the request gets is added behind the team's other lots, in the order it was taken.
  3. Hours left in the queue are gone, without a refund.

  It returns `[id, cost]` for each request handled, in order, where `cost` is the sum of `hours * price` over the lots it got.
- `lots(team)` returns the team's lots, oldest first. Lots are never joined, even if they have the same price.
- `average(team)` returns the average price of the hours the team holds, rounded down, or `0` if it holds none. It must take **O(1)** time.

Recorded requests and returns change no holdings until `settle`.

**Example**

```
RenderHours(2)
request(7, 0, 10)  -> true
settle(5)          -> [[7, 50]]            10 hours bought at 5
giveBack(0, 4)     -> true
giveBack(0, 7)     -> false                only 6 are not promised yet
request(8, 1, 6)   -> true
settle(8)          -> [[8, 36]]            4 hours at 5 from team 0, 2 bought at 8
lots(1)            -> [[4, 5], [2, 8]]
average(1)         -> 6                    36 / 6
lots(0)            -> [[6, 5]]
```

**Constraints**

- `1 <= teams <= 1000`, `0 <= team < teams`, `0 <= id <= 10^9`
- `1 <= hours <= 10^5`, `1 <= price <= 10^5`
- At most `5000` calls
