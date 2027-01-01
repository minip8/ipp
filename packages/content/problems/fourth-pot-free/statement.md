A market stall sells plants in pots and wants to tell customers what a cart costs. All amounts are whole cents.

Implement `PlantStall`:

- `PlantStall(plants, prices, offer, percent)` sets up the stall. One pot of `plants[i]` costs `prices[i]` cents, and `offer[i]` says whether that plant is part of the "fourth pot free" offer.
- `quote(cart)` returns the price of a cart. `cart` has one name per pot, in any order, so a name that appears three times means three pots of that plant.

A quote is worked out in this order:

1. **Full price.** Add up the prices of all pots.
2. **Free pots.** For every plant that is part of the offer, each **complete group of four** pots of that plant has one free pot. Pots of different plants never form a group. The **subtotal** is the full price minus the free pots.
3. **Discount.** The whole cart gets `percent` percent off the subtotal. The percentage is **doubled** if the subtotal is **more than 8000** cents or the cart holds **more than 12** pots, free ones included. It is doubled only once, even if both are true. The discount is rounded to whole cents, and exactly half a cent is rounded up.

Return `[full price, value of the free pots, discount, total]`, where the total is the subtotal minus the discount.

If the cart contains a name that the stall does not sell, there is no quote at all: return an empty array. An empty cart gives `[0, 0, 0, 0]`. Quotes do not affect each other.

**Example**

```
PlantStall(["fern", "olive"], [450, 2900], [true, false], 5)
quote(["fern"])                                            ->  [450, 0, 23, 427]
quote(["fern", "fern", "olive", "fern", "fern", "fern"])   ->  [5150, 450, 235, 4465]
quote(["olive", "olive", "olive", "olive"])                ->  [11600, 0, 1160, 10440]
quote(["fern", "rose"])                                    ->  []
```

- 5% of 450 is 22.5, which is rounded up to 23.
- Five ferns contain one complete group of four, so one fern is free. 5% of the subtotal 4700 is 235.
- Olives are not part of the offer. The subtotal is more than 8000, so the discount is 10%.

**Constraints**

- `1 <= plants.length == prices.length == offer.length <= 10^4`, and no name appears twice in `plants`
- `1 <= prices[i] <= 10^6`, `0 <= percent <= 50`
- Names have 1 to 10 lowercase letters.
- At most `10^4` calls, with at most `10^5` pots in all carts together
