class Solution:
    def leastEffort(self, plants: list[int], taps: int) -> float:
        xs = sorted(plants)
        n = len(xs)
        total, squares = [0], [0]
        for x in xs:
            total.append(total[-1] + x)
            squares.append(squares[-1] + x * x)

        def cost(i, j):  # one tap, at the mean, for xs[i:j]
            m, s = j - i, total[j] - total[i]
            return (m * (squares[j] - squares[i]) - s * s) / m

        costs = [[cost(i, j) for i in range(j)] for j in range(n + 1)]
        best = [0.0] + [float("inf")] * n  # best[j]: the first j plants with the taps used so far
        for _ in range(taps):
            best = [0.0] + [min(b + c for b, c in zip(best, costs[j])) for j in range(1, n + 1)]
        return best[n]
