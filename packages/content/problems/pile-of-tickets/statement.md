A repair shop keeps its job tickets in one pile. Each ticket has an urgency, a positive whole number. Most of the time the mechanic takes the ticket on top, but sometimes pulls out the most urgent one, wherever it is in the pile.

Write a class `TicketPile`:

- `TicketPile(urgencies)` starts with these tickets in the pile. The first one is at the bottom and the last one is on top. The list can be empty.
- `add(urgency)` puts a ticket on top.
- `top()` returns the urgency of the ticket on top.
- `takeTop()` removes the ticket on top and returns its urgency.
- `most()` returns the highest urgency in the pile.
- `takeMost()` removes the ticket with the highest urgency and returns that urgency. If several tickets share it, the one **nearest the top** is removed. All other tickets keep their order.

On an empty pile, `top`, `takeTop`, `most` and `takeMost` return `-1` and change nothing.

**Example**

```
pile = TicketPile([4, 9, 2])
pile.add(9)        // bottom 4, 9, 2, 9 top
pile.takeMost()    // 9, the one on top: 4, 9, 2 is left
pile.top()         // 2
pile.most()        // 9
pile.takeMost()    // 9: 4, 2 is left
pile.takeTop()     // 2
pile.takeTop()     // 4
pile.takeTop()     // -1
```

**Constraints**

- `0 <= urgencies.length <= 10^5`
- `1 <= urgency <= 10^9`
- At most `10^5` calls in total. Looking at every ticket in each call is too slow.
