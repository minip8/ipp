class Solution:
    def largestSquare(self, cost: list[list[int]], budget: int) -> int:
        m, n = len(cost), len(cost[0])
        P = [[0] * (n + 1) for _ in range(m + 1)]
        for r in range(m):
            row = 0
            for c in range(n):
                row += cost[r][c]
                P[r + 1][c + 1] = P[r][c + 1] + row

        def fits(L: int) -> bool:
            for r in range(m - L + 1):
                Pr, PrL = P[r], P[r + L]
                for c in range(n - L + 1):
                    if PrL[c + L] - Pr[c + L] - PrL[c] + Pr[c] <= budget:
                        return True
            return False

        lo, hi = 0, min(m, n)  # largest L with fits(L); fits(0) is true
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if fits(mid):
                lo = mid
            else:
                hi = mid - 1
        return lo
