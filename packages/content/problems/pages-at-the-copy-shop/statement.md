A copy shop has several copiers, numbered from `0`, and each has its own line of customers. A copier always works for the customer at the front of its line. Customers may still change how many pages they want. Write the class `CopyShop`.

- `CopyShop(copiers)` opens the shop with that many copiers and nobody in line.
- `join(copier, customer, pages)` puts `customer` at the end of the line of `copier`. They want `pages` pages in total.
- `change(customer, pages)` sets the total that the customer wants to `pages`. It returns `true` if this makes the customer leave, and `false` otherwise.
  - If the new total is **larger** than the old one, the customer goes to the **end of the same line**.
  - Otherwise the customer keeps their place. If at least `pages` pages are already printed for them, they leave **at once**, wherever they stand in the line.
  - If the customer is not in any line, nothing happens.
- `run(copier, pages)` lets one copier print `pages` pages. When the customer at the front has all their pages, they leave and the copier goes on with the next one. If the line becomes empty, the remaining pages are not printed. It returns the customers who leave, in the order in which they leave.
- `runAll()` lets **every** copier with a line print one page. It returns the customers who leave, in the order of their copiers' numbers.

Pages already printed for a customer always count, also after a move to the end of the line. Somebody who has left may join again later and then starts from zero.

**Example**

```
CopyShop(2)
join(0, 11, 5)
join(0, 12, 2)
join(1, 13, 1)
run(0, 3)       -> []          customer 11 has 3 of 5 pages
change(11, 6)   -> false       more pages: 11 is now behind 12 and needs 3 more
runAll()        -> [13]        copier 0 prints the first page for 12
run(0, 3)       -> [12]        one page for 12, two for 11
change(11, 4)   -> true        11 already has 5 pages
runAll()        -> []          nobody is left
```

**Constraints**

- `1 <= copiers <= 10`, `0 <= copier < copiers`, `0 <= customer <= 10^9`
- `1 <= pages <= 10^9` in `join` and `run`, `0 <= pages <= 10^9` in `change`
- `join` is never called for a customer who is in a line.
- At most `5 * 10^4` calls
