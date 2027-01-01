import heapq


class QuoteBoard:
    def __init__(self, venues: int):
        # Bid prices are stored negated, so that the best price is the smallest on both sides.
        self.sign = {"bid": -1, "ask": 1}
        self.totals = {side: [{} for _ in range(venues)] for side in self.sign}
        self.prices = {side: [[] for _ in range(venues)] for side in self.sign}
        self.everywhere = {side: [] for side in self.sign}  # (price, venue)

    def add(self, venue: int, side: str, price: int, quantity: int) -> None:
        price *= self.sign[side]
        totals = self.totals[side][venue]
        before = totals.get(price, 0)
        if before + quantity == 0:
            del totals[price]
            return
        totals[price] = before + quantity
        if before == 0:
            heapq.heappush(self.prices[side][venue], price)
            heapq.heappush(self.everywhere[side], (price, venue))

    def bestAt(self, venue: int) -> list[int]:
        answer = []
        for side in ("bid", "ask"):
            totals, prices = self.totals[side][venue], self.prices[side][venue]
            while prices and prices[0] not in totals:
                heapq.heappop(prices)
            answer += [abs(prices[0]), totals[prices[0]]] if prices else [0, -1]
        return answer

    def bestOverall(self) -> list[int]:
        answer = []
        for side in ("bid", "ask"):
            totals, heap = self.totals[side], self.everywhere[side]
            while heap and heap[0][0] not in totals[heap[0][1]]:
                heapq.heappop(heap)
            answer += [abs(heap[0][0]), heap[0][1]] if heap else [0, -1]
        return answer
