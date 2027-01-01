class Solution:
    def countDays(self, start: int, end: int, most: int) -> int:
        size = max(start + most, end) + 2  # one spare place above the highest count
        ways = [0] * size
        ways[start] = 1
        total = ways[end]
        for _ in range(most):
            ways = [(ways[c - 1] if c else 0) + ways[c + 1] for c in range(size - 1)] + [0]
            total += ways[end]
        return total
