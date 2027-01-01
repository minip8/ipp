class Solution:
    def largestCanvas(self, rings: list[list[int]]) -> int:
        diagonals = {}  # (sum of x, sum of y, squared length) -> one end and the other
        best = 0
        for i, (x1, y1) in enumerate(rings):
            for j in range(i):
                x2, y2 = rings[j]
                key = (x1 + x2, y1 + y2, (x1 - x2) ** 2 + (y1 - y2) ** 2)
                group = diagonals.get(key)
                if group is None:
                    diagonals[key] = [(x1, y1, x2, y2)]
                    continue
                for bx, by, cx, cy in group:
                    area = abs((bx - x1) * (cy - y1) - (by - y1) * (cx - x1))
                    if area > best:
                        best = area
                group.append((x1, y1, x2, y2))
        return best
