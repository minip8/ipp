from heapq import heapify, heappop, heappush


class Solution:
    def assignRegisters(self, n: int, clashes: list[list[int]], k: int) -> list[int]:
        near = [[] for _ in range(n)]
        for a, b in clashes:
            near[a].append(b)
            near[b].append(a)
        left = [len(x) for x in near]  # clashes with variables not yet removed
        easy = [v for v in range(n) if left[v] < k]
        hard = [(-left[v], v) for v in range(n) if left[v] >= k]  # may hold outdated entries
        heapify(easy)
        heapify(hard)
        removed = [False] * n
        order = []
        while len(order) < n:
            if easy:
                v = heappop(easy)
            else:
                count, v = heappop(hard)
                if removed[v] or -count != left[v]:
                    continue
            removed[v] = True
            order.append(v)
            for u in near[v]:
                if removed[u]:
                    continue
                left[u] -= 1
                if left[u] == k - 1:
                    heappush(easy, u)
                elif left[u] >= k:
                    heappush(hard, (-left[u], u))
        register = [-1] * n
        for v in reversed(order):
            taken = {register[u] for u in near[v]}
            register[v] = next((r for r in range(k) if r not in taken), -1)
        return register
