One instrument is traded at several venues, numbered `0` to `venues - 1`. At each venue people offer to buy it (**bids**) and to sell it (**asks**) at different prices. Keep track of how much is on offer, and report the best prices: the **highest** bid and the **lowest** ask.

- `QuoteBoard(venues)` starts with nothing on offer anywhere.
- `add(venue, side, price, quantity)` adds `quantity` to what is on offer at that venue, side and price. `side` is `"bid"` or `"ask"`. A negative `quantity` takes some away. When the total at a price is zero, that price is no longer on offer, until more is added.
- `bestAt(venue)` returns `[bidPrice, bidQuantity, askPrice, askQuantity]` for one venue: its best bid and best ask, each with the total quantity at that price.
- `bestOverall()` returns `[bidPrice, bidVenue, askPrice, askVenue]`: the best bid and the best ask over all venues, and where each of them is. If several venues share the best price, give the one with the **lowest number**.

If a side has nothing on offer, its two numbers are `0, -1` in both methods.

The board only records. Nothing is traded, even when a bid is as high as an ask or higher.

**Example**

```
QuoteBoard(3)
add(0, "bid", 50, 10)
add(0, "bid", 52, 4)
add(2, "bid", 52, 9)
add(1, "ask", 55, 7)
bestAt(0)                -> [52, 4, 0, -1]    nobody sells at venue 0
bestOverall()            -> [52, 0, 55, 1]    venues 0 and 2 both bid 52
add(0, "bid", 52, -4)
bestAt(0)                -> [50, 10, 0, -1]
bestOverall()            -> [52, 2, 55, 1]
```

**Constraints**

- `1 <= venues <= 1000`, `0 <= venue < venues`, `1 <= price <= 10^9`
- `-10^6 <= quantity <= 10^6` and `quantity != 0`
- The total at a price never goes below `0` and never exceeds `10^9`.
- At most `10^5` calls
