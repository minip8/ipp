A shop sells a few tents at a very low price, one to a buyer. Whoever gets a tent must pay quickly, or it goes to somebody else. Whoever gets none waits in line, but not for ever.

`TentSale(stock, patience, payTime)` starts the sale with `stock` tents. Every call carries the current time in seconds.

- `join(time, buyer)`: if the buyer is already waiting, has a tent reserved or has paid, it returns `false` and nothing changes. Otherwise it returns `true`. If a tent is in stock, it is **reserved** for the buyer. If not, the buyer goes to the end of the line.
- `pay(time, buyer)`: if a tent is reserved for the buyer, it is now sold, and the call returns `true`. Otherwise it returns `false`.
- `leave(time, buyer)`: if the buyer is waiting, they leave the line. If a tent is reserved for them, it goes back. In both cases it returns `true`. Otherwise it returns `false`.
- `status(time, buyer)` returns `"waiting"`, `"reserved"`, `"paid"` or `"none"`.
- `inStock(time)` returns the number of tents that are neither reserved nor sold.

**The clock**

- A tent that is reserved at time `t` must be paid for **before** `t + payTime`. At that time it goes back.
- A tent that goes back, for whatever reason, is at once reserved for the first buyer in line, from that time on. If the line is empty, it is in stock again.
- A buyer who has been in line since time `t` still takes a tent that goes back at `t + patience`. If there is none for them by then, they give up at that time.

So everything that happens at the time of a call happens in this order: first unpaid tents go back and are given out, then buyers give up, and then the call itself is carried out. All this also happens when there are no calls: many tents may have gone from buyer to buyer since the last one.

A buyer who has left, given up or not paid can join again.

**Example**

```
TentSale(1, 5, 10)
join(0, 7)     -> true      reserved for 7 until 10
join(4, 8)     -> true      waits until 9
join(6, 9)     -> true      waits until 11
status(9, 8)   -> "none"    gave up
pay(10, 7)     -> false     too late, and 9 has the tent since 10
status(10, 9)  -> "reserved"
join(12, 7)    -> true      waits until 17
pay(19, 9)     -> true
status(19, 7)  -> "none"
inStock(30)    -> 0
```

**Constraints**

- `1 <= stock <= 10^5`, `1 <= patience, payTime <= 10^9`
- `0 <= time <= 10^9`, never decreasing from one call to the next
- `0 <= buyer <= 10^9`
- At most `10^5` calls
