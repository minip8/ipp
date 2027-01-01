class Solution:
    def compareRings(self, pairs: list[list[int]]) -> list[str]:
        words = []
        for x1, y1, r1, x2, y2, r2 in pairs:
            dist = (x1 - x2) ** 2 + (y1 - y2) ** 2
            far = (r1 + r2) ** 2
            near = (r1 - r2) ** 2
            if dist == 0:
                words.append("same" if r1 == r2 else "concentric")
            elif dist == far:
                words.append("outside")
            elif dist == near:
                words.append("inside")
            elif near < dist < far:
                words.append("crossing")
            else:
                words.append("apart")
        return words
