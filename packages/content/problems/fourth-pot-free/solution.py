from collections import Counter


class PlantStall:
    BIG_SUBTOTAL = 8000
    BIG_COUNT = 12
    GROUP = 4

    def __init__(self, plants: list[str], prices: list[int], offer: list[bool], percent: int):
        self.price = dict(zip(plants, prices))
        self.offer = {plant for plant, included in zip(plants, offer) if included}
        self.percent = percent

    def quote(self, cart: list[str]) -> list[int]:
        full = free = 0
        for plant, pots in Counter(cart).items():
            if plant not in self.price:
                return []
            full += pots * self.price[plant]
            if plant in self.offer:
                free += pots // self.GROUP * self.price[plant]
        subtotal = full - free
        percent = self.percent
        if subtotal > self.BIG_SUBTOTAL or len(cart) > self.BIG_COUNT:
            percent *= 2
        discount = (subtotal * percent + 50) // 100
        return [full, free, discount, subtotal - discount]
