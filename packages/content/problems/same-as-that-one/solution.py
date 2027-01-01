class Solution:
    def countDrinks(self, menu: list[str], orders: list[str]) -> list[int]:
        place = {name: i for i, name in enumerate(menu)}
        counts = [0] * len(menu)
        drinks = []  # drinks[i]: place on the menu of order i + 1
        for order in orders:
            drink = drinks[int(order[1:]) - 1] if order[0] == "=" else place[order]
            drinks.append(drink)
            counts[drink] += 1
        return counts
