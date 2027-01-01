from math import gcd


class Solution:
    def fastestStretch(self, metres: list[int], stretch: int) -> list[int]:
        best = (1, 0)  # the shortest time in intervals, as a fraction; (1, 0) is "none found yet"
        for run in (metres, metres[::-1]):  # starts on a boundary, then ends on a boundary
            n = len(run)
            end = covered = 0  # the stretch ends in interval `end`, `covered` metres lie before it
            for start in range(n):
                while end < n and covered + run[end] < stretch:
                    covered += run[end]
                    end += 1
                if end == n:
                    break
                d = run[end]
                a = (end - start) * d + stretch - covered
                if a * best[1] < best[0] * d:
                    best = (a, d)
                if end > start:
                    covered -= run[start]
                else:
                    end += 1
        a, b = best
        if b == 0:
            return []
        top, bottom = stretch * b, 10 * a
        g = gcd(top, bottom)
        return [top // g, bottom // g]
