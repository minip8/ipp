class Solution:
    def bestScore(self, kinds: list[int], points: list[int]) -> int:
        cheapest = {}
        for kind, p in zip(kinds, points):
            if p < cheapest.get(kind, p + 1):
                cheapest[kind] = p
        openers = sorted(cheapest.values())
        score = len(openers) * (sum(points) - sum(openers))
        for factor, p in enumerate(openers, 1):
            score += factor * p
        return score
