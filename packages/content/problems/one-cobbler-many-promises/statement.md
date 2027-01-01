A cobbler has promised too much. `repairs[i] = [minutes, promised]` is a pair of shoes that takes `minutes` of work and was promised for minute `promised`.

The cobbler starts at minute `0`, works on one pair at a time, finishes each pair that was begun before taking the next, and never pauses. Only the **order** of the repairs can be chosen. A repair is **on time** if it is done at minute `promised` or earlier.

Implement the class `Workbench`:

- `Workbench(repairs)` takes the list of repairs.
- `allOnTime()` returns whether some order has every repair on time.
- `worstDelay()` looks at all repairs, late ones included. The **delay** of a repair is the number of minutes by which it is done after its promised minute, or `0` if it is on time. The worst delay of an order is the largest delay in it. Return the smallest worst delay that any order can reach.
- `mostOnTime()` returns the largest number of repairs that can be on time in one order. It does not matter how late the others are.

The three questions are independent: each can have a different best order.

**Example**

```
repairs = [[4, 9], [3, 4], [5, 8]]
allOnTime()  -> false
worstDelay() -> 3
mostOnTime() -> 2
```

The work takes 12 minutes, and no repair was promised for later than minute 9, so the last one is at least 3 minutes late. In the order 1, 2, 0 they are done at minutes 3, 8 and 12, and only repair 0 is late, by 3.

Be ready to **prove** that your order for the first question is right.

**Constraints**

- `1 <= repairs.length <= 10^5`
- `1 <= minutes, promised <= 10^9`
