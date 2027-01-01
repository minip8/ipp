You have a voucher for a shop that is closing down. The voucher can be used once, and what you do not spend is lost. The shop has one piece left of each item, and `prices[i]` is the price of item `i` in cents.

Choose any set of items whose total price is at most `voucher`. Return the largest total you can reach. Buying nothing is allowed and gives `0`.

**Example**

```
prices  = [700, 450, 380, 900]
voucher = 1300
answer  = 1280
```

The items for 900 and 380 cost 1280 together. The other sets cost either less than that or more than 1300.

**Constraints**

- `0 <= prices.length <= 36`
- `1 <= prices[i] <= 10^9`
- `0 <= voucher <= 10^9`
