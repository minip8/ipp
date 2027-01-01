import heapq


class RelayNetwork:
    def __init__(self, n: int, links: list[list[int]]):
        self.out = [[] for _ in range(n)]  # city -> (link number, next city)
        self.delays = []  # link number -> current delay
        for i, (a, b, delay) in enumerate(links):
            self.out[a].append((i, b))
            self.delays.append(delay)

    def setDelay(self, link: int, delay: int) -> None:
        self.delays[link] = delay

    def arrivals(self, source: int) -> list[int]:
        best = [-1] * len(self.out)
        best[source] = 0
        heap = [(0, source)]
        while heap:
            time, city = heapq.heappop(heap)
            if time > best[city]:
                continue  # a faster way was found after this was pushed
            for link, nxt in self.out[city]:
                t = time + self.delays[link]
                if best[nxt] == -1 or t < best[nxt]:
                    best[nxt] = t
                    heapq.heappush(heap, (t, nxt))
        return best
