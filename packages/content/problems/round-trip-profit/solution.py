from math import log


class Solution:
    def profitableLoop(self, n: int, offers: list[list[int]]) -> list[int]:
        eps = 1e-9
        edges = [(a, b, log(give / get)) for a, b, give, get in offers]
        dist = [0.0] * n  # as if a virtual source reached every currency
        pred = [-1] * n
        late = -1
        for _ in range(n):
            late = -1
            for a, b, w in edges:
                d = dist[a] + w
                if d < dist[b] - eps:
                    dist[b] = d
                    pred[b] = a
                    late = b
            if late == -1:
                return []
        for _ in range(n):  # now certainly on the cycle
            late = pred[late]
        loop = [late]
        at = pred[late]
        while at != late:
            loop.append(at)
            at = pred[at]
        loop.reverse()
        first = loop.index(min(loop))
        return loop[first:] + loop[:first]
