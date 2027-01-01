class Solution:
    def cheapestRental(self, prices: list[int], bundles: list[list[str]], needed: list[str]) -> int:
        bit = {item: 1 << i for i, item in enumerate(needed)}
        cheapest = {}  # needed items in a bundle -> lowest price
        for price, items in zip(prices, bundles):
            mask = sum(bit.get(item, 0) for item in items)
            if mask:
                cheapest[mask] = min(price, cheapest.get(mask, price))
        options = list(cheapest.items())

        full = (1 << len(needed)) - 1
        unreached = sum(prices) + 1
        best = [unreached] * (full + 1)
        best[0] = 0
        # Adding a bundle never clears a bit, so increasing order settles each state before its use.
        for covered in range(full):
            base = best[covered]
            if base == unreached:
                continue
            for mask, price in options:
                if base + price < best[covered | mask]:
                    best[covered | mask] = base + price
        return best[full] if best[full] < unreached else -1
