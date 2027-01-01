from operator import mul


class Solution:
    def worthTheTrip(self, rates: list[list[int]]) -> bool:
        n = len(rates)
        into = [[rates[i][j] / 1e6 for i in range(n)] for j in range(n)]  # into[j][i]: rate from i to j
        for start in range(n):
            best = [0.0] * n  # best[j]: most of good j after exactly k swaps
            best[start] = 1.0
            for _ in range(n):
                best = [max(map(mul, best, column)) for column in into]
                if best[start] > 1.0001:
                    return True
        return False
