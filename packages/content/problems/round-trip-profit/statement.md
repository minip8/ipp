There are `n` currencies, numbered from `0`. `offers[i] = [from, to, give, get]` means that every `give` units of currency `from` can be exchanged for `get` units of currency `to`. Any amount can be exchanged at that rate, including fractions of a unit, and an offer works in one direction only.

A **loop** starts in some currency, follows offers and comes back to that currency, without visiting any other currency twice. It is **profitable** if you end with more than you started with.

Return the currencies of the profitable loop in the order in which they are visited, starting from the one with the **smallest number** and listing each currency once. If no loop is profitable, return an empty list.

**Example**

```
n = 4
offers = [[0, 1, 2, 3], [1, 0, 3, 2], [1, 3, 5, 4], [3, 0, 1, 1], [2, 0, 1, 9]]
answer = [0, 1, 3]
```

Start with 10 units of currency 0. They become 15 units of currency 1, then 12 of currency 3, then 12 of currency 0. Going from 0 to 1 and straight back gives exactly 10 again, which is no profit.

**Constraints**

- `1 <= n <= 200`, `0 <= offers.length <= 2000`
- `from != to`, and there is at most one offer for each ordered pair
- `1 <= give, get <= 10^6`
- At most one loop is profitable. If there is one, it multiplies the starting amount by at least `1.001`.
