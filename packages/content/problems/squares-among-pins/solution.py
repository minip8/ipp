class Solution:
    def countSquares(self, pins: list[list[int]]) -> int:
        points = sorted((x, y) for x, y in pins)
        at = set(points)
        found = 0
        for i, (ax, ay) in enumerate(points):
            for bx, by in points[:i]:
                # a and b as a diagonal: the other corners are at the middle plus and minus (ox, oy).
                ox, oy = by - ay, ax - bx
                sx, sy = ax + bx + ox, ay + by + oy
                if not (sx & 1 or sy & 1) and (sx // 2, sy // 2) in at and (sx // 2 - ox, sy // 2 - oy) in at:
                    found += 1
        return found // 2  # once per diagonal
