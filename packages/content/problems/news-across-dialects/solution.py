class Solution:
    def longestRoute(self, dialect: list[int], friends: list[list[int]]) -> int:
        n = len(dialect)
        nxt = [[] for _ in range(n)]
        for a, b in friends:
            if abs(dialect[a] - dialect[b]) <= 1:
                nxt[a].append(b)
                nxt[b].append(a)
        longest = 0
        for start in range(n):
            dist = [-1] * n
            dist[start] = 0
            order = [start]
            for a in order:  # grows while we walk it
                d = dist[a] + 1
                for b in nxt[a]:
                    if dist[b] < 0:
                        dist[b] = d
                        order.append(b)
            longest = max(longest, dist[order[-1]])  # the last one reached is the furthest
        return longest
