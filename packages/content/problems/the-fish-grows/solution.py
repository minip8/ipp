class Solution:
    def largestGrowth(self, growth: list[list[float]]) -> float:
        n = len(growth)
        # best[mask][last]: largest factor of a chain using exactly `mask` and ending at `last`.
        best = [[0.0] * n for _ in range(1 << n)]
        for i in range(n):
            best[1 << i][i] = 1.0
        answer = 0.0
        for mask in range(1, 1 << n):
            row = best[mask]
            if mask & (mask - 1):
                answer = max(answer, max(row))
            unused = [(j, best[mask | 1 << j]) for j in range(n) if not mask >> j & 1]
            for last in range(n):
                factor = row[last]
                if factor:
                    grows = growth[last]
                    for j, longer in unused:
                        value = factor * grows[j]
                        if value > longer[j]:
                            longer[j] = value
        return answer
