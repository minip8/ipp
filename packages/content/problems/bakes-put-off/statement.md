A bakery starts the month with an empty flour store. `flour` lists everything planned for the month, in order, in kilograms:

- a positive number is a delivery that adds that much flour,
- a negative number is a bake that uses that much flour,
- `0` changes nothing.

A bake cannot use flour that is not there, so the amount in the store must **never be negative**. To make the plan work, the baker may **put off** any bakes: each of them is taken out of its place and done at the end of the month, after everything else in the list. Deliveries cannot be moved, and everything that is not put off keeps its order.

All deliveries together bring at least as much flour as all bakes together use. Return the **fewest** bakes that have to be put off.

**Example**

```
flour = [4, -3, -2, 5, -4, 1]   ->   1
```

As planned, the store would hold 4, 1 and then -1. With the bake of 3 put off, it holds 4, 2, 7, 3, 4 and finally 1.

**Constraints**

- `1 <= flour.length <= 10^5`
- `-10^9 <= flour[i] <= 10^9`
- The sum of `flour` is at least `0`.
