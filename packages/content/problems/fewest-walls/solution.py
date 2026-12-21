from collections import deque


class Solution:
    def fewestWalls(self, grid: list[list[int]]) -> int:
        m, n = len(grid), len(grid[0])
        INF = float("inf")
        dist = [[INF] * n for _ in range(m)]
        dist[0][0] = 0
        dq = deque([(0, 0)])
        while dq:
            r, c = dq.popleft()
            d = dist[r][c]
            if r == m - 1 and c == n - 1:
                return d
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < m and 0 <= nc < n:
                    w = grid[nr][nc]
                    if d + w < dist[nr][nc]:
                        dist[nr][nc] = d + w
                        if w:
                            dq.append((nr, nc))
                        else:
                            dq.appendleft((nr, nc))
        return int(dist[m - 1][n - 1])
