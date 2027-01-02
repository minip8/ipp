A fruit grower can rent railway wagons and sell loads of fruit. Which wagons should be rented, and which load goes in which, so that the most money is left?

- `wagons[i] = [rent, room, leaves]`: what the wagon costs, how much fits in it, and when it leaves.
- `loads[j] = [price, size, latest]`: what the buyer pays if the load is delivered, how large it is, and the latest time at which its wagon may leave.

A wagon carries **at most one load**, and a load goes in **at most one wagon**. Load `j` can go in wagon `i` if `size <= room` and `leaves <= latest`. The grower pays rent only for the wagons that are used, and nothing for a load that is not sold.

`bestProfit(wagons, loads)` returns the highest possible profit: the prices of all loads that are carried, minus the rents of their wagons. Doing nothing gives 0.

The program in the editor was meant to compute this, but it **books wagons that do not pay**, and that is not all that is wrong with it. Find the faults and repair them. You may also write it anew, but the idea behind it is sound.

**Example**

```
wagons = [[50, 10, 8], [20, 4, 8]]
loads  = [[90, 4, 8], [60, 9, 9], [15, 1, 9]]
answer = 80
```

The second wagon carries the first load (90 - 20), and the first wagon carries the second load (60 - 50). The third load would not pay for either wagon.

**Constraints**

- `0 <= wagons.length, loads.length <= 60`
- `0 <= rent, price <= 10^6`
- `1 <= size, room <= 10^6`, `0 <= leaves, latest <= 10^6`
