class Solution:
    def insideTriangle(self, triangle: list[list[int]], points: list[list[int]]) -> list[bool]:
        (ax, ay), (bx, by), (cx, cy) = triangle

        def cross(ox, oy, px, py, qx, qy):
            return (px - ox) * (qy - oy) - (py - oy) * (qx - ox)

        if cross(ax, ay, bx, by, cx, cy) == 0:
            return [False] * len(points)
        out = []
        for x, y in points:
            d1 = cross(ax, ay, bx, by, x, y)
            d2 = cross(bx, by, cx, cy, x, y)
            d3 = cross(cx, cy, ax, ay, x, y)
            has_neg = d1 < 0 or d2 < 0 or d3 < 0
            has_pos = d1 > 0 or d2 > 0 or d3 > 0
            out.append(not (has_neg and has_pos))
        return out
