A farm shop has one till, which also keeps track of the stock and of the money made. All prices and costs are in whole cents. Write the class `ShopTill`. It starts with no prices, no stock and an empty basket.

- `setPrice(product, price)` sets the shelf price of one unit from now on.
- `deliver(product, quantity, unitCost)` adds `quantity` units to the stock. The shop paid `unitCost` for each of them.
- `scan(product, quantity)` puts units into the customer's basket. It returns `false` and does nothing if the product has never had a price, and returns `true` otherwise. Stock is **not** checked here.
- `putBack(product, quantity)` takes units out of the basket. It returns `false` and does nothing if the basket holds fewer than `quantity` of the product, and returns `true` otherwise.
- `pay()` sells the whole basket and returns the receipt. If the basket is empty, or the stock of **any** product in it is too small, it returns an empty list and changes nothing: the basket stays as it is.
- `profit()` returns the profit on everything sold so far: the money customers paid minus what the shop paid for the units they took. Unsold stock does not count.

**Basket.** The basket has one line per product. The first scan of a product opens its line at the end of the basket, and the line keeps the shelf price of that moment. Later scans of the product join the line at the line's price. A line that reaches zero units is removed, so the next scan of that product opens a new one.

**Stock.** Units of a product are sold in the order they were delivered, oldest delivery first.

**Receipt.** One string per line of the basket, in basket order, and then the total. Amounts have exactly two digits after the point:

```
3 x honey @ 4.50 = 13.50
total 13.50
```

**Example**

```
setPrice("honey", 450)
setPrice("candle", 1200)
deliver("honey", 2, 200)
deliver("honey", 5, 300)
scan("honey", 3)       -> true
scan("candle", 1)      -> true
pay()                  -> []       there are no candles in stock
putBack("candle", 1)   -> true
setPrice("honey", 500)
pay()                  -> ["3 x honey @ 4.50 = 13.50", "total 13.50"]
profit()               -> 650      1350 - (200 + 200 + 300)
```

**Constraints**

- `1 <= price <= 10^6`, `0 <= unitCost <= 10^6`, `1 <= quantity <= 10^6`
- Product names have 1 to 20 lowercase letters.
- At most `10^4` calls
