from heapq import heappop, heappush, heapreplace


class BookFair:
    def __init__(self):
        self.buyers = []  # [title, limit, copy or -1]
        self.prices = []  # per copy

    def trade(self, log: list[list[int]]) -> list[int]:
        unsold = {}  # title -> heap of (price, copy)
        for kind, title, amount in log:
            heap = unsold.setdefault(title, [])
            if kind == 0:
                heappush(heap, (amount, len(self.prices)))
                self.prices.append(amount)
            else:
                copy = heappop(heap)[1] if heap and heap[0][0] <= amount else -1
                self.buyers.append((title, amount, copy))
        return [copy for _, _, copy in self.buyers]

    def repair(self, bounced: list[int]) -> list[list[int]]:
        bad = set(bounced)
        returned = {}  # title -> heap of prices
        rows = []
        for buyer, (title, limit, copy) in enumerate(self.buyers):
            heap = returned.setdefault(title, [])
            if buyer in bad:
                heappush(heap, self.prices[copy])
            elif heap and copy == -1 and heap[0] <= limit:
                rows.append([buyer, heappop(heap)])
            elif heap and copy != -1 and heap[0] < self.prices[copy]:
                paid = self.prices[copy]
                rows.append([buyer, heapreplace(heap, paid) - paid])
        return rows
