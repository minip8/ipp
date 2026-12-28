class Solution:
    def fewestStreets(self, n: int, streets: list[list[int]], a: int, b: int, hub: int) -> int:
        near = [[] for _ in range(n)]
        for u, v in streets:
            near[u].append(v)
            near[v].append(u)

        def distances(source: int) -> list[int]:
            dist = [-1] * n
            dist[source] = 0
            queue = [source]
            for u in queue:
                for v in near[u]:
                    if dist[v] < 0:
                        dist[v] = dist[u] + 1
                        queue.append(v)
            return dist

        from_a, from_b, from_hub = distances(a), distances(b), distances(hub)
        if from_hub[a] < 0 or from_hub[b] < 0:
            return -1
        return min(x + y + z for x, y, z in zip(from_a, from_b, from_hub) if x >= 0)
