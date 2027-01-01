Some flatmates share a kitty. Money is paid in and taken out, and the kitty may go into debt. `balance[i]` is what it holds at the end of day `i`, in cents, and is negative when it owes money.

A **slide** goes from a day `i` to a later day `j` and loses `balance[i] - balance[j]` cents. The balance may go up and down in between. Find the slide that loses the most.

Return `[loss, i, j]`. If several slides lose the same largest amount, take the one with the smallest `i`, and among those the one with the smallest `j`. If no slide loses anything, because the balance never falls, return `[0, -1, -1]`.

**Example**

```
balance = [300, 900, 400, 1000, -200, 700, -100]
answer  = [1200, 3, 4]
```

The balance falls from 1000 on day 3 to -200 on day 4. No other pair of days loses as much: from day 3 to day 6, for instance, it is 1100.

**Constraints**

- `1 <= balance.length <= 10^5`
- `-2 * 10^9 <= balance[i] <= 2 * 10^9`
