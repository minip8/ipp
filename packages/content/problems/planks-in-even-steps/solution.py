class Solution:
    def countSteps(self, events: list[list[int]], step: int) -> list[int]:
        count = {}
        at = lambda length: count.get(length, 0)
        total, answer = 0, []
        for x, added in events:
            k = at(x)
            if step == 0:
                total += k * (k - 1) // 2 if added else -(k * (k - 1) * (k - 2) // 6)
            else:
                below, above = at(x - step), at(x + step)
                fits = above * at(x + 2 * step) + below * above + at(x - 2 * step) * below
                total += fits if added else -k * fits
            if added:
                count[x] = k + 1
            else:
                count.pop(x, None)
            answer.append(total)
        return answer
