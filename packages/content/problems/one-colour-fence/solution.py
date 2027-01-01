class Solution:
    def cheapestPaint(self, boards: list[int]) -> int:
        n = len(boards)
        best = boards[0] * n  # more than keeping the first run costs
        start = 0  # of the current run
        for i in range(1, n + 1):
            if i == n or boards[i] != boards[start]:
                best = min(best, boards[start] * (n - (i - start)))
                start = i
        return best
