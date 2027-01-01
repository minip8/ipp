from bisect import bisect_right


class Solution:
    def trueValues(self, points: list[list[int]], readings: list[int], extend: bool) -> list[int]:
        measured = {}  # dial -> [sum, count]
        for dial, temperature in points:
            entry = measured.setdefault(dial, [0, 0])
            entry[0] += temperature
            entry[1] += 1
        xs = sorted(measured)
        ys = [measured[x][0] // measured[x][1] for x in xs]
        if len(xs) == 1:
            return ys * len(readings)

        answer = []
        for x in readings:
            if not extend:
                x = min(max(x, xs[0]), xs[-1])
            i = min(max(bisect_right(xs, x) - 1, 0), len(xs) - 2)
            answer.append(ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) // (xs[i + 1] - xs[i]))
        return answer
