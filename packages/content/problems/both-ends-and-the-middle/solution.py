class Solution:
    def countEchoes(self, change: list[int]) -> int:
        starts = {}  # (value, sum the days before a partner must have) -> number of days
        echoes = total = 0
        for value in change:
            echoes += starts.get((value, total), 0)
            total += value
            key = (value, total + value)
            starts[key] = starts.get(key, 0) + 1
        return echoes
