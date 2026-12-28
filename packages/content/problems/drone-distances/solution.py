class Solution:
    def findDrones(self, grid: list[str], query: list[int]) -> list[list[int]]:
        m, n = len(grid), len(grid[0])
        left_want, up_want, down_want, right_want = query

        def vertical(rows):
            """Distance to the nearest pillar among the rows already seen, for every cell."""
            out, dist = {}, [1] * n
            for r in rows:
                out[r] = dist
                dist = [1 if ch == "#" else d + 1 for ch, d in zip(grid[r], dist)]
            return out

        up, down = vertical(range(m)), vertical(range(m - 1, -1, -1))
        found = []
        for r, row in enumerate(grid):
            right, d = [0] * n, 1
            for c in range(n - 1, -1, -1):
                right[c] = d
                d = 1 if row[c] == "#" else d + 1
            left = 1
            for c, ch in enumerate(row):
                if ch == "D" and [left, up[r][c], down[r][c], right[c]] == [left_want, up_want, down_want, right_want]:
                    found.append([r, c])
                left = 1 if ch == "#" else left + 1
        return found
