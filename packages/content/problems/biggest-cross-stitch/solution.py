class Solution:
    def biggestCross(self, cloth: list[str]) -> list[int]:
        cols = len(cloth[0])

        def reach(rows: list[str]) -> list[list[int]]:
            """For each cell, the shorter of its two arms towards the rows visited before it."""
            shorter = []
            left = right = [0] * (cols + 2)  # column c is at c + 1, between two zeros
            for row in rows:
                new_left, new_right = [0] * (cols + 2), [0] * (cols + 2)
                for c, cell in enumerate(row, 1):
                    if cell == "#":
                        new_left[c] = left[c - 1] + 1
                        new_right[c] = right[c + 1] + 1
                left, right = new_left, new_right
                shorter.append([min(a, b) for a, b in zip(left[1:-1], right[1:-1])])
            return shorter

        up = reach(cloth)
        down = reach(cloth[::-1])[::-1]
        best, centre = 0, []
        for r, (above, below) in enumerate(zip(up, down)):
            for c, (a, b) in enumerate(zip(above, below)):
                if a > best and b > best:
                    best, centre = min(a, b), [r, c]
        return centre
