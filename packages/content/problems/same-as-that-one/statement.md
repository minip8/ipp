A café writes its orders into a book, one after another, numbered from **1**. An order is one of

- the name of a drink on the menu, or
- `=k`, where `k` is the number of an **earlier** order: the same drink as order `k`. Order `k` may itself be written as `=` and a number.

Count how often each drink was ordered, in either way. Return the counts in the order of `menu`, with 0 for a drink nobody ordered.

**Example**

```
menu   = ["tea", "cocoa", "latte"]
orders = ["latte", "=1", "tea", "=2"]
answer = [1, 0, 3]
```

Order 2 is the same as order 1, a latte. Order 4 is the same as order 2, so it is a latte too.

**Constraints**

- `1 <= menu.length <= 100`
- Each name has 1 to 10 lowercase letters, and no name is on the menu twice.
- `1 <= orders.length <= 10^5`
- Every name in `orders` is on the menu.
- In order number `i`, `=k` has `1 <= k < i`, and `k` is written without leading zeros.
