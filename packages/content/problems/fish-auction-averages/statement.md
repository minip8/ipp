At a harbour auction, fish is sold in lots of different sizes. Each kind of fish has its own auctioneer, who numbers the sales. Write the class that receives the sales and tells buyers the average price per kilo.

- `sale(fish, number, time, price, kilos)` reports a lot of `kilos` kilos sold at `price` cents **per kilo**. The message can be an old one that was sent again: if `number` is not **greater** than the number of the last sale used for this fish, the message is ignored and `sale` returns `false`. Otherwise the sale is used and it returns `true`. Numbers can be skipped.
- `average(fish, time, window)` returns the average price per kilo over the last `window` seconds: the total money paid divided by the total kilos, in cents, **rounded down**. It counts the used sales of this fish whose time is greater than `time - window`. If there are none, it returns `-1`.

A large lot weighs more than a small one: 10 kilos at 500 cents and 5 kilos at 800 cents average 600 cents, not 650.

Every query brings its own window, and a later query may ask for a longer one than all queries before it. The times of the calls, sales and queries together, never decrease.

**Example**

```
sale("cod", 1, 0, 500, 10)    -> true
sale("cod", 2, 30, 800, 5)    -> true
sale("cod", 2, 31, 800, 5)    -> false    number 2 was used already
average("cod", 40, 60)        -> 600      (5000 + 4000) / 15
average("cod", 40, 40)        -> 800      the first sale is exactly 40 seconds old
sale("hake", 1, 50, 300, 2)   -> true     each fish has its own numbers
average("hake", 50, 10)       -> 300
average("sole", 60, 100)      -> -1
```

**Constraints**

- `fish` has 1 to 10 lowercase letters
- `1 <= number <= 10^9`, `0 <= time <= 10^9`, `1 <= window <= 10^9`
- `1 <= price <= 10^6`, `1 <= kilos <= 10^4`
- At most `10^5` calls
