from collections import deque


def money(cents: int) -> str:
    return f"{cents // 100}.{cents % 100:02d}"


class Stock:
    """The units of one product, as lots [units left, unit cost], oldest first."""

    def __init__(self):
        self.lots = deque()
        self.units = 0

    def add(self, quantity: int, unit_cost: int) -> None:
        self.lots.append([quantity, unit_cost])
        self.units += quantity

    def take(self, quantity: int) -> int:
        """Removes the units and returns what the shop paid for them."""
        self.units -= quantity
        cost = 0
        while quantity:
            lot = self.lots[0]
            n = min(quantity, lot[0])
            cost += n * lot[1]
            quantity -= n
            lot[0] -= n
            if lot[0] == 0:
                self.lots.popleft()
        return cost


class ShopTill:
    def __init__(self):
        self.prices = {}
        self.stock = {}
        self.basket = {}  # product -> [quantity, price], in the order the lines were opened
        self.earned = 0

    def setPrice(self, product: str, price: int) -> None:
        self.prices[product] = price

    def deliver(self, product: str, quantity: int, unitCost: int) -> None:
        self.stock.setdefault(product, Stock()).add(quantity, unitCost)

    def scan(self, product: str, quantity: int) -> bool:
        if product not in self.prices:
            return False
        line = self.basket.setdefault(product, [0, self.prices[product]])
        line[0] += quantity
        return True

    def putBack(self, product: str, quantity: int) -> bool:
        line = self.basket.get(product)
        if line is None or line[0] < quantity:
            return False
        line[0] -= quantity
        if line[0] == 0:
            del self.basket[product]
        return True

    def pay(self) -> list[str]:
        for product, (quantity, _) in self.basket.items():
            if product not in self.stock or self.stock[product].units < quantity:
                return []
        if not self.basket:
            return []
        receipt, total = [], 0
        for product, (quantity, price) in self.basket.items():
            amount = quantity * price
            total += amount
            self.earned += amount - self.stock[product].take(quantity)
            receipt.append(f"{quantity} x {product} @ {money(price)} = {money(amount)}")
        receipt.append(f"total {money(total)}")
        self.basket = {}
        return receipt

    def profit(self) -> int:
        return self.earned
