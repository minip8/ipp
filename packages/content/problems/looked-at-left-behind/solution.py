from bisect import bisect_left, insort


class ShopFloor:
    def __init__(self):
        self.parent = {}  # 0 for a department
        self.counts = {}  # (product, day) -> [looks, buys]
        self.rankings = {}  # (group, day) -> sorted keys of the products with a look

    def addGroup(self, id: int, parent: int) -> None:
        self.parent[id] = parent

    def addProduct(self, id: int, parent: int) -> None:
        self.parent[id] = parent

    def look(self, product: int, day: int) -> None:
        self._record(product, day, 1, 0)

    def buy(self, product: int, day: int) -> None:
        self._record(product, day, 0, 1)

    def worst(self, group: int, day: int, k: int) -> list[int]:
        return [product for _, _, product in self.rankings.get((group, day), [])[:k]]

    def _record(self, product, day, looks, buys):
        count = self.counts.setdefault((product, day), [0, 0])
        old = self._key(product, count)
        count[0] += looks
        count[1] += buys
        new = self._key(product, count)
        if not new:
            return
        group = self.parent[product]
        while group:
            ranking = self.rankings.setdefault((group, day), [])
            if old:
                del ranking[bisect_left(ranking, old)]
            insort(ranking, new)
            group = self.parent[group]

    def _key(self, product, count):
        # Counts are at most 10^4, so equal rates give equal floats and different rates do not.
        looks, buys = count
        return (buys / looks, -looks, product) if looks else None
