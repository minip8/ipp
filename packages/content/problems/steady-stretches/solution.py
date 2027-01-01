class Solution:
    def steadyStretches(self, wind: list[int], k: int) -> list[int]:
        # The error of a stretch is (sum of squares) - sum^2 / size. The squares add up to the same
        # total for every split, so the best split has the largest total of sum^2 / size.
        n = len(wind)
        pre = [0]
        for x in wind:
            pre.append(pre[-1] + x)
        gain = [0.0] + [pre[i] * pre[i] / i for i in range(1, n + 1)]  # with one stretch
        starts = []  # starts[p][i]: where the last of p + 2 stretches over the first i hours starts
        for parts in range(2, k + 1):
            new, start = [0.0] * (n + 1), [0] * (n + 1)
            for i in range(n if parts == k else parts, n + 1):
                top, total = -1.0, pre[i]
                for j in range(parts - 1, i):
                    s = total - pre[j]
                    g = gain[j] + s * s / (i - j)
                    if g > top:
                        top = g
                        start[i] = j
                new[i] = top
            gain = new
            starts.append(start)
        answer, end = [], n
        for start in reversed(starts):
            end = start[end]
            answer.append(end)
        return [0] + answer[::-1]
