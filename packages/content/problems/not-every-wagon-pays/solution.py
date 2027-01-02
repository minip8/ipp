class Plan:
    """Which wagon carries which load. It starts empty and grows by one load at a time."""

    def __init__(self, wagons, loads):
        self.wagons = wagons
        self.loads = loads
        self.wagon_of = {}  # load -> wagon

    def profit(self, wagon, load):
        """What this pair earns, or None if the load cannot go in the wagon."""
        rent, room, leaves = self.wagons[wagon]
        price, size, latest = self.loads[load]
        if size > room or leaves > latest:
            return None
        return price - rent

    def best_change(self):
        """
        The best way to carry one more load with one more wagon: (gain, moves), or None if there is none.
        To make room, wagons that are in use may move on to other loads. A move is (wagon, load).
        """
        n = len(self.loads)
        gain = [None] * n  # the best gain of a change whose last move is to this load
        moves = [[] for _ in range(n)]

        used = set(self.wagon_of.values())
        for wagon in range(len(self.wagons)):
            if wagon in used:
                continue
            for load in range(n):
                value = self.profit(wagon, load)
                if value is not None and (gain[load] is None or value > gain[load]):
                    gain[load] = value
                    moves[load] = [(wagon, load)]

        for _ in range(len(self.wagon_of)):
            better = False
            for load, wagon in self.wagon_of.items():
                if gain[load] is None:
                    continue
                # The load gets another wagon, so its present one is free for some other load.
                for other in range(n):
                    value = self.profit(wagon, other)
                    if value is None:
                        continue
                    value += gain[load] - self.profit(wagon, load)
                    if gain[other] is None or value > gain[other]:
                        gain[other] = value
                        moves[other] = moves[load] + [(wagon, other)]
                        better = True
            if not better:
                break

        best = None
        for load in range(n):
            if load in self.wagon_of or gain[load] is None:
                continue
            if best is None or gain[load] > best[0]:
                best = (gain[load], moves[load])
        return best

    def apply(self, moves):
        for wagon, load in moves:
            self.wagon_of[load] = wagon

    def total(self):
        return sum(self.profit(wagon, load) for load, wagon in self.wagon_of.items())


class Solution:
    def bestProfit(self, wagons: list[list[int]], loads: list[list[int]]) -> int:
        plan = Plan(wagons, loads)
        while True:
            change = plan.best_change()
            if change is None or change[0] <= 0:
                break
            plan.apply(change[1])
        return plan.total()
