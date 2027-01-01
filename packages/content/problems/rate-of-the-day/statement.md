A kiosk in a ferry port sells in many currencies and wants to know how much it sold each day in its own currency. Days and currencies are numbered.

- `sales[i] = [day, currency, amount]` is one sale of `amount` cents in `currency`.
- `rates[j] = [currency, start, rate]` is an exchange rate. From day `start` on, one cent of `currency` is worth `rate / 10000` cents of the kiosk's own currency. The rate holds until the day before the next `start` of the **same** currency, or forever if there is none.

Both lists are in any order. A sale on a day when its currency has no rate yet is **left out**.

Add up the exact values of all sales of a day first, and only then round the total to whole cents. Half a cent is rounded up.

Return `[day, total]` for every day that has at least one sale that was not left out, sorted by day.

**Example**

```
sales  = [[4, 7, 1000], [5, 7, 1000], [5, 2, 333], [1, 2, 50]]
rates  = [[7, 5, 12000], [7, 1, 11000], [2, 3, 5000]]
answer = [[4, 1100], [5, 1367]]
```

Currency 7 is worth 1.1 on day 4 and 1.2 from day 5 on. Day 5 has 1200 + 166.5 = 1366.5 cents, which is rounded up. On day 1 there is no rate for currency 2 yet.

**Constraints**

- `1 <= sales.length <= 10^5`, `0 <= rates.length <= 10^5`
- `0 <= day, start <= 10^9`, `0 <= currency <= 10^9`
- `1 <= amount, rate <= 10^6`
- No two rates have the same currency and the same start.
