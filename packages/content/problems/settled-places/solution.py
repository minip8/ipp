class Solution:
    def settledPlaces(self, n: int, results: list[list[int]]) -> list[int]:
        beaten = [[] for _ in range(n)]
        losses = [0] * n
        for winner, loser in results:
            beaten[winner].append(loser)
            losses[loser] += 1
        stronger = [0] * n  # bit q of stronger[p]: q is known to be stronger than p
        order = [p for p in range(n) if losses[p] == 0]
        for p in order:
            above = stronger[p] | 1 << p
            for q in beaten[p]:
                stronger[q] |= above
                losses[q] -= 1
                if losses[q] == 0:
                    order.append(q)
        weaker = [0] * n
        for p in reversed(order):
            for q in beaten[p]:
                weaker[p] |= weaker[q] | 1 << q
        places = []
        for p in range(n):
            above, below = bin(stronger[p]).count("1"), bin(weaker[p]).count("1")
            places.append(above + 1 if above + below == n - 1 else 0)
        return places
