class Solution:
    def scan(self, points: list[int]) -> list[list[int]]:
        m = 1
        while m < len(points):
            m *= 2
        card = points + [0] * (m - len(points))
        half = 1
        while half < m:
            for right in range(2 * half - 1, m, 2 * half):
                card[right] += card[right - half]
            half *= 2
        up = card[:]
        card[m - 1] = 0
        half = m // 2
        while half:
            for right in range(2 * half - 1, m, 2 * half):
                left = card[right - half]
                card[right - half] = card[right]
                card[right] += left
            half //= 2
        return [up, card, [before + own for before, own in zip(card, points)]]
