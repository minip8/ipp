from functools import cache
from itertools import combinations
from math import comb


class Solution:
    def card(self, cols: int, perRow: int, band: int, k: int) -> list[list[int]]:
        layouts = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1) if a + b + c]

        @cache
        def count(left: int, a: int, b: int, c: int) -> int:
            """Ways to fill the last `left` columns if the rows still need a, b and c numbers."""
            if min(a, b, c) < 0 or max(a, b, c) > left:
                return 0
            if left == 0:
                return 1
            return sum(comb(band, x + y + z) * count(left - 1, a - x, b - y, c - z) for x, y, z in layouts)

        need = (perRow,) * 3
        if k > count(cols, *need):
            return []
        columns = []
        for j in range(cols):
            options = []
            for layout in layouts:
                for numbers in combinations(range(j * band + 1, (j + 1) * band + 1), sum(layout)):
                    it = iter(numbers)
                    options.append(tuple(next(it) if full else 0 for full in layout))
            for column in sorted(options):
                rest = tuple(n - (v > 0) for n, v in zip(need, column))
                ways = count(cols - j - 1, *rest)
                if k <= ways:
                    columns.append(column)
                    need = rest
                    break
                k -= ways
        return [list(row) for row in zip(*columns)]
