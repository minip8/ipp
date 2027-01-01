class Solution:
    def frogsHeard(self, n: int, ponds: list[list[int]]) -> list[list[int]]:
        change = [[0] * (n + 1) for _ in range(n + 1)]
        for row, col, reach, frogs in ponds:
            top, bottom = max(0, row - reach), min(n, row + reach + 1)
            left, right = max(0, col - reach), min(n, col + reach + 1)
            change[top][left] += frogs
            change[top][right] -= frogs
            change[bottom][left] -= frogs
            change[bottom][right] += frogs
        heard = []
        above = [0] * n
        for r in range(n):
            in_row, line = 0, []
            for c in range(n):
                in_row += change[r][c]
                line.append(in_row + above[c])
            heard.append(line)
            above = line
        return heard
