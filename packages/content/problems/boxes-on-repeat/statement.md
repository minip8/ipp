A farm sells vegetable boxes by subscription. Every kind of box has a price and comes every so many days, and the house is charged on each day a box comes. Write the program that does the charging. It has its own calendar: `BoxShop()` starts on **day 0**, and the day changes only through `advance`.

- `offer(box, price, every)` offers a kind of box at `price` cents, coming every `every` days. It returns `true` if this box is new. If the box is already offered, it changes the price and the number of days, and returns `false`.
- `subscribe(house, box)` starts a subscription: the house is charged the price of the box **at once**, today, and the next charge is due `every` days from today. It returns `true`. If the box was never offered, or the house is subscribed to it now, it returns `false` and nothing happens.
- `cancel(house, box)` ends the subscription, so that no more charges follow, and returns `true`. Nothing is paid back. If the house is not subscribed to this box, it returns `false`.
- `advance(days)` moves the calendar on by `days` days and makes every charge that falls due on the way, **including those due on the new day**. It returns them as rows `[day, house, box, cents]`, sorted by day, then by house, then by box.
- `total(house)` returns the sum of all charges this house has had so far, including those made by `subscribe`. It is `0` for a house that never had one.

When a charge is made, it uses the price of **that day**, and the next one is then due `every` days later, with `every` as it is on that day. So a changed offer never moves a charge that is already due on some day, but that charge has the new price, and the one after it follows the new number of days.

A house that cancels and subscribes again starts afresh: it is charged at once, and the days count from there.

**Example**

```
offer(1, 500, 7)     -> true
offer(2, 300, 3)     -> true
subscribe(40, 1)     -> true      500 on day 0, next on day 7
subscribe(40, 2)     -> true      300 on day 0, next on day 3
advance(6)           -> [[3, 40, 2, 300], [6, 40, 2, 300]]
offer(1, 450, 10)    -> false
cancel(40, 2)        -> true
advance(11)          -> [[7, 40, 1, 450], [17, 40, 1, 450]]
total(40)            -> 2300
```

Box 1 was already due on day 7. That charge has the new price, and the next one comes 10 days later.

**Constraints**

- `1 <= house, box <= 10^9`, `1 <= price <= 10^6`, `1 <= every <= 10^9`
- `1 <= days`, and the calendar never goes beyond day `10^9`
- At most `3 * 10^4` calls, and all calls of `advance` together return at most `3 * 10^4` rows
