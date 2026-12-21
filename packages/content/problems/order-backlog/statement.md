An exchange receives batches of orders for one stock, in the order given. `orders[i] = [price, amount, type]` is a batch of `amount` identical orders at `price`, where `type` is `0` for **buy** and `1` for **sell**. Orders that do not trade wait in a **backlog**.

When a batch arrives:

- A **buy** at price `p` trades with the **cheapest** sell orders in the backlog, as long as their price is at most `p`. Each trade removes one buy and one sell order.
- A **sell** at price `p` trades with the **most expensive** buy orders in the backlog, as long as their price is at least `p`.
- Whatever is left of the batch joins the backlog.

Return the total number of orders left in the backlog after all batches, **modulo `10^9 + 7`**.

**Example**

```
orders = [[10, 5, 0], [15, 2, 1], [25, 1, 1], [30, 4, 0]]   ->   6
```

The 5 buys at 10 wait (no sells yet). The 2 sells at 15 and the 1 sell at 25 find no buy at 15 or more, so they wait too. The 4 buys at 30 trade with the 2 sells at 15 and the 1 sell at 25, and 1 buy at 30 is left. The backlog holds 5 buys at 10 and 1 buy at 30: 6 orders.

**Constraints**

- `1 <= orders.length <= 10^5`
- `1 <= price, amount <= 10^9`
