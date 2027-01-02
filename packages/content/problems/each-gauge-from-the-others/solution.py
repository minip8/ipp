from operator import mul


class Solution:
    def predict(self, log: list[list[int]], now: list[int]) -> list[list[float]]:
        n, p = len(log), len(now)
        columns = [list(c) for c in zip(*log)]
        sums = [sum(c) for c in columns]
        # Products of the centred columns, times n. Whole numbers, so nothing is lost before the division.
        gram = [[0.0] * p for _ in range(p)]
        for i in range(p):
            for j in range(i + 1):
                gram[i][j] = gram[j][i] = (n * sum(map(mul, columns[i], columns[j])) - sums[i] * sums[j]) / n
        inv = self.inverse(gram)
        away = [x - s / n for x, s in zip(now, sums)]
        out = []
        for j in range(p):
            d = inv[j][j]
            # The weight of gauge k is -inv[j][k] / d, and the error is 1 / d.
            out.append([now[j] - sum(map(mul, inv[j], away)) / d, 1 / d])
        return out

    def inverse(self, a: list[list[float]]) -> list[list[float]]:
        """Gauss-Jordan in place. A positive definite matrix needs no row swaps."""
        p = len(a)
        for c in range(p):
            pivot = 1 / a[c][c]
            a[c][c] = 1.0
            top = a[c] = [x * pivot for x in a[c]]
            for r in range(p):
                if r != c:
                    row = a[r]
                    f = row[c]
                    row[c] = 0.0
                    a[r] = [x - f * y for x, y in zip(row, top)]
        return a
