A coin dealer writes everything into one long book: what each kind of coin is worth, and every deal made. Now and then the dealer looks at one kind of coin and asks which deal went worst, seen from today.

`commands` holds the lines of the book in order. Each line has one of three forms:

- `[1, coin, value]`: from now on, one coin of this kind is worth `value`.
- `[2, coin, price, count]`: a deal. If `count` is positive, the dealer **bought** `count` coins for `price` each. If it is negative, the dealer **sold** `-count` coins for `price` each.
- `[3, coin]`: a question. Which deal in this kind of coin has the largest **loss per coin** at its current value?

The loss per coin is `price - value` for coins bought and `value - price` for coins sold. It is always measured against the value at the time of the question, not at the time of the deal. Dealing in a coin does not change its value, and the dealer may sell coins that were never bought.

A deal is named by its index in `commands`. If several deals have the same largest loss, the answer is the **latest** of them. If no deal in this coin has a loss above zero, or the coin has not been given a value yet, the answer is `-1`.

Return the answers to all questions, in order.

**Example**

```
commands = [[1, 7, 100], [2, 7, 104, 5], [2, 7, 90, -1], [3, 7],
            [1, 7, 95], [3, 7], [1, 7, 110], [3, 7]]
answer   = [2, 1, 2]
```

| question | value | deal 1, bought for 104 | deal 2, sold for 90 | answer |
|---|---|---|---|---|
| index 3 | 100 | loses 4 | loses 10 | 2 |
| index 5 | 95 | loses 9 | loses 5 | 1 |
| index 7 | 110 | gains 6 | loses 20 | 2 |

**Constraints**

- `1 <= commands.length <= 10^5`
- `1 <= coin, value, price <= 10^9`
- `-10^4 <= count <= 10^4`, `count != 0`
