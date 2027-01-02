class Solution:
    def group(self, coffees: list[list[int]], start: list[list[int]]) -> list[int]:
        # A centre is a list of sums and the number of coffees to divide them by.
        centres = [(list(s), 1) for s in start]
        groups = []
        while True:
            new = []
            for coffee in coffees:
                best, best_d, best_n = -1, 0, 1  # squared distance is best_d / best_n^2
                for g, (sums, n) in enumerate(centres):
                    d = 0
                    for x, s in zip(coffee, sums):
                        d += (x * n - s) ** 2
                    if best < 0 or d * best_n * best_n < best_d * n * n:
                        best, best_d, best_n = g, d, n
                new.append(best)
            if new == groups:
                return groups
            groups = new
            for g in range(len(centres)):
                mine = [c for c, own in zip(coffees, groups) if own == g]
                if mine:
                    centres[g] = ([sum(column) for column in zip(*mine)], len(mine))
