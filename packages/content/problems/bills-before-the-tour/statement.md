A choir is saving for a tour. It has `savings` euros today and no income until then, only bills: `bills[i] = [amount, day]` means that `amount` euros leave the account on `day`. The list is in no particular order, and several bills may fall on the same day.

While the tour is being planned, two kinds of `requests` come in:

- `[i, amount, day]`: bill `i` has changed. From now on it is `amount` euros on `day`, and what it said before no longer counts. The numbers of the bills start at `0`.
- `[day]`: how much will be in the account at the **end** of this day, as the bills stand now? All bills of that day and of earlier days have been paid by then. The balance may be negative.

The requests are about a plan, so they do not have to come in the order of the days. Return the answers to all requests of the second kind, in order.

**Example**

```
savings  = 1000
bills    = [[300, 10], [50, 4], [200, 10]]
requests = [[9], [10], [0, 350, 12], [10], [12], [1, 0, 4], [4]]
answer   = [950, 450, 750, 400, 1000]
```

By day 9 only bill 1 is paid. By day 10 all three are, which leaves 450. Then bill 0 becomes 350 euros on day 12, so 750 are left on day 10 and 400 on day 12. Bill 1 drops to nothing, and the account still holds everything on day 4.

**Constraints**

- `0 <= savings <= 10^9`
- `1 <= bills.length <= 5 * 10^4`, `1 <= requests.length <= 5 * 10^4`
- `0 <= amount <= 10^6`, `1 <= day <= 10^5`
- `0 <= i < bills.length`
