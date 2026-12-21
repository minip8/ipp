A company sells `totalShares` shares in an offering. Each bidder places one bid `bids[i] = [userId, shares, price, timestamp]`: they want up to `shares` shares at `price` each. Shares are allocated like this:

1. Bids are served from the **highest price** down.
2. If the shares left cover every bid at the current price, each of those bids gets everything it asked for.
3. Otherwise the shares left are dealt out **one at a time, round-robin**, to the bids at that price in order of `timestamp` (earliest first; equal timestamps by smaller `userId`), skipping bids that are already full, until no shares are left.
4. Once no shares are left, every remaining bid gets nothing.

Return the `userId`s of the bidders who receive **no shares at all**, in increasing order.

**Example**

```
bids = [[1, 5, 5, 0], [2, 7, 8, 1], [3, 7, 5, 1], [4, 10, 3, 3]]
totalShares = 18                     ->   [4]
```

User 2 bids highest and gets 7 shares, leaving 11. Users 1 and 3 bid 5 and ask for 12 between them, more than 11, so the 11 shares go round-robin: 1, 3, 1, 3, ... User 1 ends with 5 and user 3 with 6. Nothing is left for user 4.

**Constraints**

- `1 <= bids.length <= 10^5`; user ids are distinct
- `1 <= shares, price <= 10^9`, `0 <= timestamp <= 10^9`
- `1 <= totalShares <= 10^9`
