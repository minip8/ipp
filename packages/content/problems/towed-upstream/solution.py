import heapq


class Solution:
    def cheapestTrip(self, n: int, channels: list[list[int]], start: int, goal: int) -> int:
        edges = [[] for _ in range(n)]
        for up, down, fee in channels:
            edges[up].append((down, 0))
            edges[down].append((up, fee))
        best = [float("inf")] * n
        best[start] = 0
        heap = [(0, start)]
        while heap:
            cost, stage = heapq.heappop(heap)
            if stage == goal:
                return cost
            if cost > best[stage]:
                continue
            for to, fee in edges[stage]:
                if cost + fee < best[to]:
                    best[to] = cost + fee
                    heapq.heappush(heap, (cost + fee, to))
        return -1
