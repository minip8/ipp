class Solution:
    def highestBalance(self, n: int, deposits: list[list[int]]) -> int:
        delta: dict[int, int] = {}
        for first, last, amount in deposits:
            delta[first] = delta.get(first, 0) + amount
            delta[last + 1] = delta.get(last + 1, 0) - amount
        best = running = 0
        for pos in sorted(delta):
            running += delta[pos]
            best = max(best, running)
        return best
