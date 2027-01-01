import heapq


class Solution:
    def mostCrates(self, weight: list[int], limit: list[int]) -> int:
        used = []  # max-heap of the weights in the tower, negated
        total = 0
        for most, w in sorted((w + m, w) for w, m in zip(weight, limit)):
            heapq.heappush(used, -w)
            total += w
            if total > most:
                total += heapq.heappop(used)
        return len(used)
