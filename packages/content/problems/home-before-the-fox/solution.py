class Farm:
    def __init__(self, n: int, tracks: list[list[int]]):
        self.next = [[] for _ in range(n)]
        for a, b in tracks:
            self.next[a].append(b)
            self.next[b].append(a)

    def _distances(self, source: int) -> list[int]:
        dist = [-1] * len(self.next)
        dist[source] = 0
        queue = [source]
        for gate in queue:  # grows while it is read
            for other in self.next[gate]:
                if dist[other] < 0:
                    dist[other] = dist[gate] + 1
                    queue.append(other)
        return dist

    def steps(self, start: int, home: int) -> int:
        return self._distances(start)[home]

    def onTheWay(self, start: int, home: int) -> list[int]:
        before = self._distances(start)
        if before[home] < 0:
            return []
        after = self._distances(home)
        # unreachable gates have -1 twice, which is never a route length
        return [g for g in range(len(self.next)) if before[g] + after[g] == before[home]]

    def safe(self, hen: int, fox: int, home: int) -> bool:
        dist = self._distances(home)
        return dist[hen] >= 0 and (dist[fox] < 0 or dist[hen] < dist[fox])
