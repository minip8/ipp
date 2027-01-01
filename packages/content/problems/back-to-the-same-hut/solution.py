from heapq import heappush, heappop


class Solution:
    def shortestTours(self, n: int, runs: list[list[int]]) -> list[int]:
        leaving = [[] for _ in range(n)]
        for a, b, minutes in runs:
            leaving[a].append((b, minutes))

        def tour(home):
            reached = [None] * n  # home stays open until a run leads back to it
            heap = [(0, home)]
            started = False
            while heap:
                time, hut = heappop(heap)
                if started:
                    if hut == home:
                        return time
                    if time > reached[hut]:
                        continue
                started = True
                for to, minutes in leaving[hut]:
                    later = time + minutes
                    if reached[to] is None or later < reached[to]:
                        reached[to] = later
                        heappush(heap, (later, to))
            return 0

        return [tour(home) for home in range(n)]
