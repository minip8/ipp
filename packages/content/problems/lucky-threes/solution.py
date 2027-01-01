class Solution:
    def bestScore(self, points: list[int]) -> int:
        n = len(points)
        prime = [True] * max(n, 2)
        prime[0] = prime[1] = False
        for p in range(2, int(n**0.5) + 1):
            if prime[p]:
                for multiple in range(p * p, n, p):
                    prime[multiple] = False
        lucky = [p for p in range(3, n, 10) if prime[p]]

        best = [0] * n  # best[i]: highest score with the counter on square i
        best[0] = points[0]
        for i in range(1, n):
            before = best[i - 1]
            for p in lucky:
                if p > i:
                    break
                if best[i - p] > before:
                    before = best[i - p]
            best[i] = before + points[i]
        return best[-1]
