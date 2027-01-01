class Solution:
    def finalStock(self, entries: list[str], depot: str) -> list[str]:
        log = []
        for entry in entries:
            time, camp, item, change = entry.split()
            log.append((int(time), camp, item, int(change)))
        log.sort(key=lambda e: e[0])  # stable, so ties keep their listed order

        stock = {}  # (camp, item) -> amount
        for _, camp, item, change in log:
            left = stock.get((camp, item), 0) + change
            if left >= 0:
                stock[camp, item] = left
            elif camp != depot and stock.get((depot, item), 0) >= -left:
                stock[camp, item] = 0
                stock[depot, item] += left
        return [f"{camp} {item} {amount}" for (camp, item), amount in sorted(stock.items()) if amount]
