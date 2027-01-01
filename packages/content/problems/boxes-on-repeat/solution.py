from heapq import heappop, heappush


class BoxShop:
    def __init__(self):
        self.today = 0
        self.last_id = 0
        self.offers = {}  # box -> (price, every)
        self.active = {}  # (house, box) -> id of the current subscription
        self.totals = {}
        self.due = []  # heap of (day, house, box, subscription id)

    def _charge(self, day: int, house: int, box: int, id: int) -> int:
        price, every = self.offers[box]
        self.totals[house] = self.totals.get(house, 0) + price
        heappush(self.due, (day + every, house, box, id))
        return price

    def offer(self, box: int, price: int, every: int) -> bool:
        is_new = box not in self.offers
        self.offers[box] = (price, every)
        return is_new

    def subscribe(self, house: int, box: int) -> bool:
        if box not in self.offers or (house, box) in self.active:
            return False
        self.last_id += 1
        self.active[house, box] = self.last_id
        self._charge(self.today, house, box, self.last_id)
        return True

    def cancel(self, house: int, box: int) -> bool:
        return self.active.pop((house, box), None) is not None

    def advance(self, days: int) -> list[list[int]]:
        self.today += days
        rows = []
        while self.due and self.due[0][0] <= self.today:
            day, house, box, id = heappop(self.due)
            if self.active.get((house, box)) == id:  # not cancelled
                rows.append([day, house, box, self._charge(day, house, box, id)])
        return rows

    def total(self, house: int) -> int:
        return self.totals.get(house, 0)
