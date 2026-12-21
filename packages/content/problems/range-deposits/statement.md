A fund has `n` accounts numbered `1` to `n`, all starting with a balance of `0`. Each entry `deposits[i] = [first, last, amount]` adds `amount` to **every** account from `first` to `last` inclusive.

After all the deposits, return the highest balance of any account.

**Example**

```
n = 5, deposits = [[1, 2, 100], [2, 5, 100], [3, 4, 100]]   ->   200
```

The balances end as `[100, 200, 200, 200, 100]`.

**Constraints**

- `1 <= n <= 10^9`
- `1 <= deposits.length <= 2 · 10^5`
- `1 <= first <= last <= n`
- `0 <= amount <= 10^9`
