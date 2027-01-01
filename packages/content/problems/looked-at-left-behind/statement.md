A department store wants to know which products are looked at but rarely bought. Its **departments** contain **shelves**, and products stand on a shelf or directly in a department. Implement `ShopFloor`, which starts empty:

- `addGroup(id, parent)` adds a department if `parent` is `0`. Otherwise `parent` is a department, and this adds a shelf in it.
- `addProduct(id, parent)` adds a product to the department or shelf `parent`.
- `look(product, day)` records that a customer looked at the product on that day.
- `buy(product, day)` records that a customer bought the product on that day.
- `worst(group, day, k)` returns the ids of the `k` products with the **lowest rate** on that day, lowest first. The rate of a product is its number of buys on that day divided by its number of looks on that day. For a shelf, its own products count. For a department, the products directly in it and those on all its shelves count.

Products without a look on that day are left out, even if they were bought. With equal rates, the product with **more looks** on that day comes first, and then the one with the **smaller id**. If fewer than `k` products are left, return them all.

Days are in no particular order, and a rate can be above 1.

**Example**

```
addGroup(1, 0)                 department 1
addGroup(2, 1)                 shelf 2 in department 1
addProduct(10, 2), addProduct(11, 2), addProduct(12, 1)
look(10, 5), look(10, 5), buy(10, 5)
look(11, 5), buy(11, 5)
look(12, 5), look(12, 5), look(12, 5), buy(12, 5)
worst(2, 5, 1) -> [10]         rates: 1/2 for 10, 1/1 for 11
worst(1, 5, 2) -> [12, 10]     1/3 for 12 is lower than 1/2
worst(1, 6, 2) -> []           nobody looked at anything on day 6
```

**Constraints**

- `1 <= id <= 10^9`. Every id is added once, and groups and products never share an id.
- Every `parent`, `product` and `group` in a call was added before, and is of the right kind.
- `1 <= day <= 10^9`, `1 <= k <= 50`
- At most `10^4` calls in total
