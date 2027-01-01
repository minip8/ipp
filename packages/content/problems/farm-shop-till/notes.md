**Approaches**
- One entry per unit in stock: simple, but a single delivery can be a million units.
- Expected: per product, a queue of lots `(units left, unit cost)` and the number of units in stock. The basket is an insertion-ordered list of lines `(quantity, price)`. `pay` first checks every line against the stock, then takes units from the front lots and adds to a running profit. A lot is used up only once, so all calls together take time linear in the number of lots and basket lines handled.

**How it is built up in an interview**
1. Scan items, total them exactly, print a receipt.
2. Stock that was bought at different costs. Ask which units are sold first; here it is the oldest.
3. A sale of several products that happens completely or not at all.
4. Profit at any moment.

Ask how the candidate splits this up. Price list, stock, basket and receipt text change for different reasons, and the basket should not know about costs.

**Common wrong turns**
- Checking and taking stock in the same loop: when the third line is short, the first two are already gone.
- Reading the shelf price in `pay`. The customer pays the price from when the line was opened.
- Keeping a line with zero units: it shows up on the receipt and holds an old price and place.
- Floating-point money. With whole cents the text is `cents / 100`, a point, and `cents % 100` padded to two digits.
- Working out profit from an average cost, or from the newest cost.
- 32-bit totals: one line can reach 10^12 cents with a single scan.

**Hint ladder**
1. What do you need to remember about a delivery after some of it has been sold?
2. What has to be true before the first unit leaves the stock?
3. Which price belongs to the product, and which one to the basket line?

**Follow-ups**
- The customer walks away. Here nothing was reserved, so dropping the basket is enough. If `scan` reserved stock, abandoning would have to release it, and a forgotten basket would need a time limit.
- Refund a receipt. The sale must remember which lots it used, so that the units go back at their cost and the profit drops by the right amount.
- Several tills share the stock. The check and the taking in `pay` must be one atomic step, for example under one lock.
- Who owns what? The price list and stock live as long as the shop, a basket as long as one sale, and a receipt is a copy that later price changes must not alter.
- Taxes and "three for two": where would a discount line go?
