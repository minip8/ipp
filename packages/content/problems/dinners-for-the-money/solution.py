from bisect import bisect_left, bisect_right, insort
from collections import Counter


class DinnerList:
    def __init__(self, prices: list[int], dinners: list[list[int]]):
        self.prices = list(prices)
        self.uses = [[] for _ in prices]  # ingredient -> (dinner, portions)
        for dinner, portions in enumerate(dinners):
            for ingredient, count in Counter(portions).items():
                self.uses[ingredient].append((dinner, count))
        self.totals = [sum(prices[i] for i in portions) for portions in dinners]
        self.ordered = sorted(self.totals)

    def setPrice(self, ingredient: int, price: int) -> None:
        change = price - self.prices[ingredient]
        self.prices[ingredient] = price
        for dinner, count in self.uses[ingredient]:
            total = self.totals[dinner]
            del self.ordered[bisect_left(self.ordered, total)]
            total += change * count
            self.totals[dinner] = total
            insort(self.ordered, total)

    def countWithin(self, budget: int) -> int:
        return bisect_right(self.ordered, budget)
