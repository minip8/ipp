A pottery studio fires its pots in one big kiln. Pot `i` is ready at minute `ready[i]`, and the pots are fired in that order, in **loads** of neighbouring pots.

- A load holds at most `capacity` pots. It is fired at the minute its last pot is ready.
- Firing a load costs `fee` cents, however many pots are in it.
- Every pot costs 1 cent for each minute from when it is ready until its load is fired.

Split all pots into loads so that the total cost is as small as possible, and return the number of pots in each load, in order.

If several plans share the smallest cost, choose the one whose first load is largest. If there is still a tie, choose the one whose second load is largest, and so on.

Firings take no time, so loads never delay each other.

**Example**

```
ready    = [0, 2, 3, 20, 21]
fee      = 10
capacity = 3
answer   = [3, 2]
```

The first load is fired at minute 3: its pots wait 3, 1 and 0 minutes. The second is fired at minute 21: its pots wait 1 and 0. The total is `10 + 4 + 10 + 1 = 25` cents.

**Constraints**

- `1 <= ready.length <= 10^4`
- `0 <= ready[i] <= 10^9`, in non-decreasing order
- `0 <= fee <= 10^9`, `1 <= capacity <= 100`
