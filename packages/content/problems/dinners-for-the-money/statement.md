A cook keeps a list of dinners and wants to know how many of them fit a budget at today's market prices. Write the class `DinnerList`.

- `DinnerList(prices, dinners)`: one portion of ingredient `i` costs `prices[i]` cents. `dinners[j]` lists the ingredients of dinner `j`, one entry per portion, so an ingredient that is listed twice is paid for twice. The lists never change.
- `setPrice(ingredient, price)`: from now on, one portion of `ingredient` costs `price` cents.
- `countWithin(budget)` returns the number of dinners that cost **at most** `budget` cents at the current prices.

The cost of a dinner is the sum over its portions. Two dinners with the same list are still two dinners.

**Example**

```
prices  = [300, 120, 50]
dinners = [[0, 1], [1, 2, 2], [2]]

countWithin(220)   ->  2     the dinners cost 420, 220 and 50
setPrice(2, 80)              now 420, 280 and 80
countWithin(220)   ->  1
countWithin(420)   ->  3
```

Changes and questions come in any mix. Neither should go through the whole list of dinners adding up prices.

**Constraints**

- `1 <= prices.length <= 5000`, `1 <= dinners.length <= 5000`
- Every dinner has at least one portion, and all dinners together have at most `10^4`. No ingredient is listed more than 20 times over all dinners together.
- `1 <= prices[i], price <= 10^5`, `0 <= budget <= 10^9`
- At most 5000 calls
