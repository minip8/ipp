from bisect import bisect_right


class Sales:
    def __init__(self):
        self.last = 0  # number of the last sale used
        self.times = []
        self.money = [0]  # totals of the first i sales
        self.kilos = [0]


class FishAuction:
    def __init__(self):
        self.by_fish = {}

    def sale(self, fish: str, number: int, time: int, price: int, kilos: int) -> bool:
        s = self.by_fish.setdefault(fish, Sales())
        if number <= s.last:
            return False
        s.last = number
        s.times.append(time)
        s.money.append(s.money[-1] + price * kilos)
        s.kilos.append(s.kilos[-1] + kilos)
        return True

    def average(self, fish: str, time: int, window: int) -> int:
        s = self.by_fish.get(fish)
        if s is None:
            return -1
        first = bisect_right(s.times, time - window)
        if first == len(s.times):
            return -1
        return (s.money[-1] - s.money[first]) // (s.kilos[-1] - s.kilos[first])
