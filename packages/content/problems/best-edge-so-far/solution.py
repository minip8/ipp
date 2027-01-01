import heapq


class Solution:
    def leaders(self, trades: list[list[int]]) -> list[int]:
        score: dict[int, int] = {}
        heap: list[tuple[int, int]] = []  # (-score, trader), some out of date
        out = []
        for trader, quantity, price, value in trades:
            score[trader] = score.get(trader, 0) + (value - price) * quantity
            heapq.heappush(heap, (-score[trader], trader))
            while score[heap[0][1]] != -heap[0][0]:
                heapq.heappop(heap)
            out.append(heap[0][1])
        return out
