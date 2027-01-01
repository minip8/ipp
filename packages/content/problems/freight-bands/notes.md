**Approaches**
- Unit by unit: simple and right, but an order can have 2 * 10^9 units.
- Expected: add up the quantities per product, then go through the bands of this country. Of a quantity `q`, the band `[first, last]` gets `min(q, last) - first + 1` units if that is positive. Charge `units * cents` or `cents`. Since bands never overlap, the units of a product are all covered exactly when the band counts add up to `q`. O(order + tariff), and the bands need no sorting.

**How it is built up in an interview**
1. One price per product and country.
2. Bands, each unit at the price of its own band.
3. Bands that cost a fixed amount, mixed with the others.

A good solution to part 2 changes in one line for part 3. Ask at the start of part 2 whether the bounds are included and whether counting starts at 0 or 1; here it starts at 1 and both ends are included.

**Common wrong turns**
- Charging the whole quantity at the price of the last band it reaches.
- Off by one in the number of units in a band.
- Charging a `once` band that the order does not reach.
- Handling repeated order lines one at a time, which starts again at unit 1 for each.
- Assuming that the bands are sorted or have no gaps. A gap above the quantity does no harm.
- Returning `-1` only when the product is missing altogether.
- Treating the total as 32-bit: it can reach about 2 * 10^14.

**Hint ladder**
1. Which units of an order of 12 does the band from 5 to 10 get? And for an order of 7, or of 3?
2. Can you write that as one formula?
3. How do you notice that some unit was in no band?

**Follow-ups**
- Many orders against one tariff: group the bands by country and product, sort them, and keep the cost of all complete bands before each one. Then a binary search answers each product.
- Check a tariff when it is loaded: overlaps, gaps, and lines that cannot be read.
- Prices in several currencies, or a discount in percent. Where do you round, and how often?
- The price of an order must stay the same after the tariff changes. What do you store?
