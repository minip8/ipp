class Solution:
    def boxesLeftAlone(self, boxes: int, visits: list[list[int]], span: int, checks: list[int]) -> list[int]:
        visits = sorted(visits, key=lambda v: v[1])
        inside = [0] * (boxes + 1)  # visits per box in the current window
        alone = boxes
        first = after = 0           # the window is visits[first:after]
        answer = [0] * len(checks)
        for i in sorted(range(len(checks)), key=checks.__getitem__):
            t = checks[i]
            while after < len(visits) and visits[after][1] <= t:
                box = visits[after][0]
                alone -= inside[box] == 0
                inside[box] += 1
                after += 1
            while first < after and visits[first][1] < t - span:
                box = visits[first][0]
                inside[box] -= 1
                alone += inside[box] == 0
                first += 1
            answer[i] = alone
        return answer
