On a sailing trip, `n` friends numbered `0` to `n - 1` kept lending each other money. `loans[i] = [lender, borrower, cents]` says that `lender` gave `cents` to `borrower`.

Back on land they want to be even: everyone should get back exactly what they lent and give back exactly what they borrowed, **in total**. Who pays whom does not matter. One repayment moves any amount from one friend to another.

Return the **smallest number of repayments** after which everybody is even.

**Example**

```
n      = 5
loans  = [[0, 1, 30], [1, 2, 30], [3, 4, 20], [0, 4, 10]]
answer = 3
```

Friend 0 has lent 40 and friend 3 has lent 20. Friend 1 borrowed 30 and lent 30, so they are even already. Friends 2 and 4 each owe 30. Three repayments are enough, and two are not:

| from | to | cents |
|---|---|---|
| 2 | 0 | 30 |
| 4 | 0 | 10 |
| 4 | 3 | 20 |

**Constraints**

- `2 <= n <= 14`, `0 <= loans.length <= 10^4`
- `lender != borrower`, `1 <= cents <= 10^9`
