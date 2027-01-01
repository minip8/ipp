class Solution:
    def bestDig(self, field: list[list[int]]) -> int:
        rows, cols = len(field), len(field[0])
        # down[r + 1][c + 1]: sum from (r, c) up and to the left.
        # up[r + 1][c]: sum from (r, c) up and to the right.
        down = [[0] * (cols + 1) for _ in range(rows + 1)]
        up = [[0] * (cols + 1) for _ in range(rows + 1)]
        for r in range(rows):
            for c in range(cols):
                down[r + 1][c + 1] = down[r][c] + field[r][c]
                up[r + 1][c] = up[r][c + 1] + field[r][c]

        best = max(map(max, field))
        for r in range(1, rows - 1):
            down_r, down_below, up_r, up_below = down[r], down[r + 1], up[r], up[r + 1]
            for c in range(1, cols - 1):
                total = field[r][c]
                for k in range(1, min(r, c, rows - 1 - r, cols - 1 - c) + 1):
                    total += (
                        down_r[c + k] - down[r - k][c]  # top to right
                        + up[r + k][c + 1] - up_r[c + k + 1]  # right to bottom
                        + down[r + k + 1][c + 1] - down_below[c - k + 1]  # bottom to left
                        + up_below[c - k] - up[r - k + 1][c]  # left to top
                    )
                    if total > best:
                        best = total
        return best
